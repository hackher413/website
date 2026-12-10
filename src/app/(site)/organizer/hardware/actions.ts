"use server";

import { and, asc, eq, ilike, type SQL } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { forbidden, notFound } from "next/navigation";
import { z } from "zod";

import { db } from "@/db";
import { hardwareItems, type HardwareItem } from "@/db/schema";
import { requireOrganizer } from "@/lib/auth";
import { hardwareCheckoutEnabled } from "@/lib/features";
import { parseHardwareSpreadsheet } from "@/lib/hardware/spreadsheet";

const HARDWARE_PATH = "/organizer/hardware";
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

const hardwareItemInputSchema = z.object({
  name: z.string().trim().min(1, "Name is required.").max(200),
  category: z.string().trim().min(1, "Category is required.").max(100),
  count: z.coerce.number().int().min(0, "Count must be 0 or more."),
  binNumber: z
    .union([z.coerce.number().int().min(0), z.literal(""), z.null(), z.undefined()])
    .transform((v) => (v === "" || v == null ? null : v)),
  notes: z
    .string()
    .trim()
    .max(500)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
  uid: z
    .string()
    .trim()
    .max(64)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
  link: z
    .string()
    .trim()
    .max(500)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
});

export type HardwareItemInput = z.input<typeof hardwareItemInputSchema>;

export type HardwareActionResult =
  | { ok: true; message?: string }
  | { ok: false; error: string };

function assertFeatureEnabled() {
  if (!hardwareCheckoutEnabled) {
    notFound();
  }
}

export async function fetchHardwareInventory(filters?: {
  query?: string;
  category?: string;
  bin?: number | null;
}): Promise<{
  items: HardwareItem[];
  categories: string[];
  bins: number[];
}> {
  assertFeatureEnabled();
  await requireOrganizer();

  const conditions: SQL[] = [];
  const q = filters?.query?.trim();
  if (q) {
    const pattern = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
    conditions.push(ilike(hardwareItems.name, pattern));
  }
  if (filters?.category?.trim()) {
    conditions.push(eq(hardwareItems.category, filters.category.trim()));
  }
  if (typeof filters?.bin === "number" && Number.isInteger(filters.bin)) {
    conditions.push(eq(hardwareItems.binNumber, filters.bin));
  }

  const [items, allMeta] = await Promise.all([
    db
      .select()
      .from(hardwareItems)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(asc(hardwareItems.name), asc(hardwareItems.binNumber)),
    db
      .select({
        category: hardwareItems.category,
        binNumber: hardwareItems.binNumber,
      })
      .from(hardwareItems),
  ]);

  const categories = [...new Set(allMeta.map((r) => r.category))].sort();
  const bins = [
    ...new Set(
      allMeta
        .map((r) => r.binNumber)
        .filter((b): b is number => typeof b === "number"),
    ),
  ].sort((a, b) => a - b);

  return { items, categories, bins };
}

export async function createHardwareItem(
  input: HardwareItemInput,
): Promise<HardwareActionResult> {
  assertFeatureEnabled();
  await requireOrganizer();

  const parsed = hardwareItemInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid hardware item.",
    };
  }

  await db.insert(hardwareItems).values(parsed.data);
  revalidatePath(HARDWARE_PATH);
  return { ok: true, message: `Added ${parsed.data.name}.` };
}

export async function updateHardwareItem(
  id: string,
  input: HardwareItemInput,
): Promise<HardwareActionResult> {
  assertFeatureEnabled();
  await requireOrganizer();

  const parsed = hardwareItemInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid hardware item.",
    };
  }

  const [updated] = await db
    .update(hardwareItems)
    .set(parsed.data)
    .where(eq(hardwareItems.id, id))
    .returning({ id: hardwareItems.id });

  if (!updated) {
    return { ok: false, error: "Hardware item not found." };
  }

  revalidatePath(HARDWARE_PATH);
  return { ok: true, message: `Updated ${parsed.data.name}.` };
}

/** Deleting inventory rows is admin-only (matches old Dashboard permissions). */
export async function deleteHardwareItem(
  id: string,
): Promise<HardwareActionResult> {
  assertFeatureEnabled();
  const { role } = await requireOrganizer();
  if (role !== "admin") {
    forbidden();
  }

  const [deleted] = await db
    .delete(hardwareItems)
    .where(eq(hardwareItems.id, id))
    .returning({ id: hardwareItems.id });

  if (!deleted) {
    return { ok: false, error: "Hardware item not found." };
  }

  revalidatePath(HARDWARE_PATH);
  return { ok: true, message: "Deleted hardware item." };
}

export async function importHardwareSpreadsheet(
  formData: FormData,
): Promise<HardwareActionResult> {
  assertFeatureEnabled();
  await requireOrganizer();

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: "Choose an .xlsx or .csv file to import." };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { ok: false, error: "File is too large (5 MB max)." };
  }

  const buffer = await file.arrayBuffer();
  const parsed = parseHardwareSpreadsheet(buffer);
  if (!parsed.ok) {
    return parsed;
  }

  const replaceExisting = formData.get("replace") === "on";
  if (replaceExisting) {
    await db.delete(hardwareItems);
  }

  await db.insert(hardwareItems).values(parsed.items);
  revalidatePath(HARDWARE_PATH);

  return {
    ok: true,
    message: `Imported ${parsed.items.length} hardware item${parsed.items.length === 1 ? "" : "s"}${replaceExisting ? " (replaced existing inventory)" : ""}.`,
  };
}
