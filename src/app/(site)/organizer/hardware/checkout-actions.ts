"use server";

import { and, desc, eq, gt, ilike, or, sql, type SQL } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";

import { db } from "@/db";
import {
  applications,
  hardwareCheckoutLogs,
  hardwareCheckouts,
  hardwareItems,
  type ApplicationStatus,
  type HardwareItem,
} from "@/db/schema";
import { requireOrganizer } from "@/lib/auth";
import { parseCheckInCode } from "@/lib/check-in/code";
import { hardwareCheckoutEnabled } from "@/lib/features";

const ORGANIZER_HARDWARE_PATH = "/organizer/hardware";
const ALL_CHECKOUTS_PATH = "/organizer/hardware/checkouts";

export type BorrowerSummary = {
  id: string;
  clerkUserId: string;
  firstName: string;
  lastName: string;
  email: string;
  status: ApplicationStatus;
  checkedInAt: Date | null;
};

export type ActiveCheckoutRow = {
  checkoutId: string;
  createdAt: Date;
  hardwareItemId: string;
  itemName: string;
  itemCategory: string;
  itemBinNumber: number | null;
  applicationId: string;
  attendeeFirstName: string;
  attendeeLastName: string;
  attendeeEmail: string;
};

export type BorrowerLookupResult =
  | {
      ok: true;
      borrower: BorrowerSummary;
      activeLoans: ActiveCheckoutRow[];
    }
  | {
      ok: true;
      candidates: BorrowerSummary[];
    }
  | { ok: false; error: string };

export type CheckoutActionResult =
  | { ok: true; message: string; warning?: string }
  | { ok: false; error: string };

function assertFeatureEnabled() {
  if (!hardwareCheckoutEnabled) {
    notFound();
  }
}

async function fetchLoansForApplication(
  applicationId: string,
): Promise<ActiveCheckoutRow[]> {
  return db
    .select({
      checkoutId: hardwareCheckouts.id,
      createdAt: hardwareCheckouts.createdAt,
      hardwareItemId: hardwareItems.id,
      itemName: hardwareItems.name,
      itemCategory: hardwareItems.category,
      itemBinNumber: hardwareItems.binNumber,
      applicationId: applications.id,
      attendeeFirstName: applications.firstName,
      attendeeLastName: applications.lastName,
      attendeeEmail: applications.email,
    })
    .from(hardwareCheckouts)
    .innerJoin(
      hardwareItems,
      eq(hardwareCheckouts.hardwareItemId, hardwareItems.id),
    )
    .innerJoin(
      applications,
      eq(hardwareCheckouts.applicationId, applications.id),
    )
    .where(eq(hardwareCheckouts.applicationId, applicationId))
    .orderBy(desc(hardwareCheckouts.createdAt));
}

/**
 * Resolve an attendee for the hardware desk by scanned Hive Admit QR code
 * (`applications.id`) or by name/email search.
 */
export async function lookupHardwareBorrower(
  rawQuery: string,
): Promise<BorrowerLookupResult> {
  assertFeatureEnabled();
  await requireOrganizer();

  const query = rawQuery.trim();
  if (!query) {
    return { ok: false, error: "Scan a QR code or enter a name or email." };
  }

  const code = parseCheckInCode(query);
  if (code) {
    const [borrower] = await db
      .select({
        id: applications.id,
        clerkUserId: applications.clerkUserId,
        firstName: applications.firstName,
        lastName: applications.lastName,
        email: applications.email,
        status: applications.status,
        checkedInAt: applications.checkedInAt,
      })
      .from(applications)
      .where(eq(applications.id, code))
      .limit(1);

    if (!borrower) {
      return { ok: false, error: "No applicant matches that QR code." };
    }

    const activeLoans = await fetchLoansForApplication(borrower.id);
    return { ok: true, borrower, activeLoans };
  }

  const terms = query.split(/\s+/).filter(Boolean);
  const filters: SQL[] = terms.map((term) => {
    const pattern = `%${term.replace(/[\\%_]/g, "\\$&")}%`;
    return or(
      ilike(applications.firstName, pattern),
      ilike(applications.lastName, pattern),
      ilike(applications.email, pattern),
    )!;
  });

  const candidates = await db
    .select({
      id: applications.id,
      clerkUserId: applications.clerkUserId,
      firstName: applications.firstName,
      lastName: applications.lastName,
      email: applications.email,
      status: applications.status,
      checkedInAt: applications.checkedInAt,
    })
    .from(applications)
    .where(and(...filters))
    .limit(10);

  if (candidates.length === 0) {
    return { ok: false, error: "No applicant matches that search." };
  }

  if (candidates.length === 1) {
    const borrower = candidates[0]!;
    const activeLoans = await fetchLoansForApplication(borrower.id);
    return { ok: true, borrower, activeLoans };
  }

  return { ok: true, candidates };
}

/**
 * Atomically check out one unit of `hardwareItemId` to `applicationId`.
 * Uses a conditional UPDATE (`count > 0`) so concurrent scans cannot oversell stock.
 */
export async function checkoutHardwareItem(
  applicationId: string,
  hardwareItemId: string,
): Promise<CheckoutActionResult> {
  assertFeatureEnabled();
  const organizer = await requireOrganizer();

  const [borrower] = await db
    .select({
      id: applications.id,
      clerkUserId: applications.clerkUserId,
      firstName: applications.firstName,
      lastName: applications.lastName,
      email: applications.email,
      checkedInAt: applications.checkedInAt,
    })
    .from(applications)
    .where(eq(applications.id, applicationId))
    .limit(1);

  if (!borrower) {
    return { ok: false, error: "Applicant not found." };
  }

  const [updatedItem] = await db
    .update(hardwareItems)
    .set({ count: sql`${hardwareItems.count} - 1` })
    .where(and(eq(hardwareItems.id, hardwareItemId), gt(hardwareItems.count, 0)))
    .returning({
      id: hardwareItems.id,
      name: hardwareItems.name,
      count: hardwareItems.count,
    });

  if (!updatedItem) {
    return { ok: false, error: "This item is out of stock (or no longer exists)." };
  }

  await Promise.all([
    db.insert(hardwareCheckouts).values({
      hardwareItemId: updatedItem.id,
      applicationId: borrower.id,
      clerkUserId: borrower.clerkUserId,
      email: borrower.email,
      checkedOutBy: organizer.userId,
    }),
    db.insert(hardwareCheckoutLogs).values({
      hardwareItemId: updatedItem.id,
      applicationId: borrower.id,
      clerkUserId: borrower.clerkUserId,
      actorUserId: organizer.userId,
      action: "checked_out",
      message: `${updatedItem.count} now available.`,
    }),
  ]);

  revalidatePath(ORGANIZER_HARDWARE_PATH);
  revalidatePath(ALL_CHECKOUTS_PATH);
  revalidatePath(`/hardware/${updatedItem.id}`);

  const warning = !borrower.checkedInAt
    ? "Note: this attendee has not been checked in at the event yet."
    : undefined;

  return {
    ok: true,
    message: `Checked out ${updatedItem.name} (${updatedItem.count} left).`,
    warning,
  };
}

/**
 * Return an active hardware checkout: deletes the loan row first (preventing
 * double-returns), increments stock, and appends an audit log entry.
 */
export async function returnHardwareCheckout(
  checkoutId: string,
): Promise<CheckoutActionResult> {
  assertFeatureEnabled();
  const organizer = await requireOrganizer();

  const [deleted] = await db
    .delete(hardwareCheckouts)
    .where(eq(hardwareCheckouts.id, checkoutId))
    .returning({
      id: hardwareCheckouts.id,
      hardwareItemId: hardwareCheckouts.hardwareItemId,
      applicationId: hardwareCheckouts.applicationId,
      clerkUserId: hardwareCheckouts.clerkUserId,
    });

  if (!deleted) {
    return { ok: false, error: "That checkout was already returned." };
  }

  const [updatedItem] = await db
    .update(hardwareItems)
    .set({ count: sql`${hardwareItems.count} + 1` })
    .where(eq(hardwareItems.id, deleted.hardwareItemId))
    .returning({
      id: hardwareItems.id,
      name: hardwareItems.name,
      count: hardwareItems.count,
    });

  if (updatedItem) {
    await db.insert(hardwareCheckoutLogs).values({
      hardwareItemId: updatedItem.id,
      applicationId: deleted.applicationId,
      clerkUserId: deleted.clerkUserId,
      actorUserId: organizer.userId,
      action: "returned",
      message: `${updatedItem.count} now available.`,
    });
  }

  revalidatePath(ORGANIZER_HARDWARE_PATH);
  revalidatePath(ALL_CHECKOUTS_PATH);
  revalidatePath(`/hardware/${deleted.hardwareItemId}`);

  return {
    ok: true,
    message: updatedItem
      ? `Returned ${updatedItem.name} (${updatedItem.count} now available).`
      : "Hardware returned.",
  };
}

export async function fetchAllActiveCheckouts(
  query = "",
): Promise<ActiveCheckoutRow[]> {
  assertFeatureEnabled();
  await requireOrganizer();

  const terms = query.trim().split(/\s+/).filter(Boolean);
  const filters: SQL[] = terms.map((term) => {
    const pattern = `%${term.replace(/[\\%_]/g, "\\$&")}%`;
    return or(
      ilike(applications.firstName, pattern),
      ilike(applications.lastName, pattern),
      ilike(applications.email, pattern),
      ilike(hardwareItems.name, pattern),
    )!;
  });

  return db
    .select({
      checkoutId: hardwareCheckouts.id,
      createdAt: hardwareCheckouts.createdAt,
      hardwareItemId: hardwareItems.id,
      itemName: hardwareItems.name,
      itemCategory: hardwareItems.category,
      itemBinNumber: hardwareItems.binNumber,
      applicationId: applications.id,
      attendeeFirstName: applications.firstName,
      attendeeLastName: applications.lastName,
      attendeeEmail: applications.email,
    })
    .from(hardwareCheckouts)
    .innerJoin(
      hardwareItems,
      eq(hardwareCheckouts.hardwareItemId, hardwareItems.id),
    )
    .innerJoin(
      applications,
      eq(hardwareCheckouts.applicationId, applications.id),
    )
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(desc(hardwareCheckouts.createdAt));
}

export async function fetchHardwareItemDetail(itemId: string): Promise<{
  item: HardwareItem;
  activeCheckouts: ActiveCheckoutRow[];
  logs: Array<{
    id: string;
    action: string;
    message: string | null;
    createdAt: Date;
    attendeeName: string | null;
    attendeeEmail: string | null;
  }>;
}> {
  assertFeatureEnabled();
  await requireOrganizer();

  const [item] = await db
    .select()
    .from(hardwareItems)
    .where(eq(hardwareItems.id, itemId))
    .limit(1);

  if (!item) {
    notFound();
  }

  const [activeCheckouts, rawLogs] = await Promise.all([
    db
      .select({
        checkoutId: hardwareCheckouts.id,
        createdAt: hardwareCheckouts.createdAt,
        hardwareItemId: hardwareItems.id,
        itemName: hardwareItems.name,
        itemCategory: hardwareItems.category,
        itemBinNumber: hardwareItems.binNumber,
        applicationId: applications.id,
        attendeeFirstName: applications.firstName,
        attendeeLastName: applications.lastName,
        attendeeEmail: applications.email,
      })
      .from(hardwareCheckouts)
      .innerJoin(
        hardwareItems,
        eq(hardwareCheckouts.hardwareItemId, hardwareItems.id),
      )
      .innerJoin(
        applications,
        eq(hardwareCheckouts.applicationId, applications.id),
      )
      .where(eq(hardwareCheckouts.hardwareItemId, item.id))
      .orderBy(desc(hardwareCheckouts.createdAt)),
    db
      .select({
        id: hardwareCheckoutLogs.id,
        action: hardwareCheckoutLogs.action,
        message: hardwareCheckoutLogs.message,
        createdAt: hardwareCheckoutLogs.createdAt,
        firstName: applications.firstName,
        lastName: applications.lastName,
        email: applications.email,
      })
      .from(hardwareCheckoutLogs)
      .leftJoin(
        applications,
        eq(hardwareCheckoutLogs.applicationId, applications.id),
      )
      .where(eq(hardwareCheckoutLogs.hardwareItemId, item.id))
      .orderBy(desc(hardwareCheckoutLogs.createdAt))
      .limit(100),
  ]);

  const logs = rawLogs.map((row) => ({
    id: row.id,
    action: row.action,
    message: row.message,
    createdAt: row.createdAt,
    attendeeName:
      [row.firstName, row.lastName].filter(Boolean).join(" ") || null,
    attendeeEmail: row.email ?? null,
  }));

  return { item, activeCheckouts, logs };
}
