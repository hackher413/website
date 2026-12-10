import * as XLSX from "xlsx";
import { beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({
  protect: vi.fn(),
  currentUser: vi.fn(),
  insert: vi.fn(),
  values: vi.fn(),
  delete: vi.fn(),
  deleteWhere: vi.fn(),
  returning: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth: { protect: session.protect },
  currentUser: session.currentUser,
}));
vi.mock("next/navigation", () => ({
  forbidden: () => {
    throw new Error("403");
  },
  notFound: () => {
    throw new Error("404");
  },
}));
vi.mock("next/cache", () => ({
  revalidatePath: session.revalidatePath,
}));
vi.mock("@/db", () => ({
  db: {
    insert: session.insert,
    delete: session.delete,
  },
}));

import {
  createHardwareItem,
  deleteHardwareItem,
} from "@/app/(site)/organizer/hardware/actions";
import { parseHardwareSpreadsheet } from "@/lib/hardware/spreadsheet";

function workbookBuffer(rows: unknown[][]): Uint8Array {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
  return XLSX.write(wb, { type: "array", bookType: "xlsx" }) as Uint8Array;
}

beforeEach(() => {
  vi.clearAllMocks();
  session.protect.mockResolvedValue({ userId: "user_organizer" });
  session.currentUser.mockResolvedValue({ publicMetadata: { role: "organizer" } });
  session.insert.mockReturnValue({ values: session.values });
  session.values.mockResolvedValue(undefined);
  session.delete.mockReturnValue({ where: session.deleteWhere });
  session.deleteWhere.mockReturnValue({ returning: session.returning });
  session.returning.mockResolvedValue([{ id: "item_1" }]);
});

describe("parseHardwareSpreadsheet", () => {
  it("parses HUM XIV layout with blank row 1, duplicate names across bins, and mixed notes", () => {
    const buf = workbookBuffer([
      [null, null, null, null, null],
      ["Name", "Quantity", "Category", "Bin Number", "Missing/Comments"],
      ["Arduino Starter Kit", 3, "Microcontrollers & Dev Boards", 2, 2],
      ["Arduino Starter Kit", 2, "Microcontrollers & Dev Boards", 25, null],
      ["IR Avoidance Sensor Module", 10, "Microcontrollers & Dev Boards", 2, "in bin 11"],
      ["Arduino Motor Shield Rev3", 0, "Microcontrollers & Dev Boards", null, null],
      [null, null, null, null, null],
    ]);

    const res = parseHardwareSpreadsheet(buf);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.items).toHaveLength(4);
    expect(res.items[0]).toMatchObject({
      name: "Arduino Starter Kit",
      count: 3,
      category: "Microcontrollers & Dev Boards",
      binNumber: 2,
      notes: "2",
    });
    expect(res.items[1]).toMatchObject({
      name: "Arduino Starter Kit",
      count: 2,
      binNumber: 25,
      notes: null,
    });
    expect(res.items[2].notes).toBe("in bin 11");
    expect(res.items[3]).toMatchObject({ count: 0, binNumber: null });
  });

  it("rejects spreadsheets without Name and Quantity headers", () => {
    const buf = workbookBuffer([
      ["Item", "Price"],
      ["Widget", 10],
    ]);

    const res = parseHardwareSpreadsheet(buf);
    expect(res.ok).toBe(false);
  });
});

describe("hardware inventory actions", () => {
  it("allows organizers to create items", async () => {
    const res = await createHardwareItem({
      name: "Arduino Uno",
      category: "Microcontrollers & Dev Boards",
      count: 15,
      binNumber: 26,
    });

    expect(res.ok).toBe(true);
    expect(session.values).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Arduino Uno",
        count: 15,
        binNumber: 26,
      }),
    );
  });

  it("blocks non-admin organizers from deleting items", async () => {
    await expect(deleteHardwareItem("item_1")).rejects.toThrow("403");
    expect(session.delete).not.toHaveBeenCalled();
  });

  it("allows admins to delete items", async () => {
    session.currentUser.mockResolvedValue({ publicMetadata: { role: "admin" } });

    const res = await deleteHardwareItem("item_1");
    expect(res.ok).toBe(true);
    expect(session.delete).toHaveBeenCalled();
  });
});
