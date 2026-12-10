import { beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({
  protect: vi.fn(),
  currentUser: vi.fn(),
  select: vi.fn(),
  from: vi.fn(),
  where: vi.fn(),
  limit: vi.fn(),
  update: vi.fn(),
  set: vi.fn(),
  updateWhere: vi.fn(),
  updateReturning: vi.fn(),
  insert: vi.fn(),
  insertValues: vi.fn(),
  delete: vi.fn(),
  deleteWhere: vi.fn(),
  deleteReturning: vi.fn(),
  revalidatePath: vi.fn(),
  borrowerRows: [] as Record<string, unknown>[],
  updatedItemRows: [] as Record<string, unknown>[],
  deletedCheckoutRows: [] as Record<string, unknown>[],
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
    select: session.select,
    update: session.update,
    insert: session.insert,
    delete: session.delete,
  },
}));

import {
  checkoutHardwareItem,
  returnHardwareCheckout,
} from "@/app/(site)/organizer/hardware/checkout-actions";

const appId = "11111111-1111-4111-8111-111111111111";
const itemId = "22222222-2222-4222-8222-222222222222";
const checkoutId = "33333333-3333-4333-8333-333333333333";

const checkedInBorrower = {
  id: appId,
  clerkUserId: "user_priya",
  firstName: "Priya",
  lastName: "Patel",
  email: "priya@example.edu",
  checkedInAt: new Date("2026-12-10T18:00:00Z"),
};

beforeEach(() => {
  vi.clearAllMocks();
  session.borrowerRows = [checkedInBorrower];
  session.updatedItemRows = [{ id: itemId, name: "Arduino Uno", count: 14 }];
  session.deletedCheckoutRows = [
    {
      id: checkoutId,
      hardwareItemId: itemId,
      applicationId: appId,
      clerkUserId: "user_priya",
    },
  ];
  session.protect.mockResolvedValue({ userId: "user_organizer" });
  session.currentUser.mockResolvedValue({ publicMetadata: { role: "organizer" } });
  session.select.mockReturnValue({ from: session.from });
  session.from.mockReturnValue({ where: session.where });
  session.where.mockReturnValue({ limit: session.limit });
  session.limit.mockImplementation(async () => session.borrowerRows);
  session.update.mockReturnValue({ set: session.set });
  session.set.mockReturnValue({ where: session.updateWhere });
  session.updateWhere.mockReturnValue({ returning: session.updateReturning });
  session.updateReturning.mockImplementation(async () => session.updatedItemRows);
  session.insert.mockReturnValue({ values: session.insertValues });
  session.insertValues.mockResolvedValue(undefined);
  session.delete.mockReturnValue({ where: session.deleteWhere });
  session.deleteWhere.mockReturnValue({ returning: session.deleteReturning });
  session.deleteReturning.mockImplementation(async () => session.deletedCheckoutRows);
});

describe("checkoutHardwareItem", () => {
  it("blocks non-organizers", async () => {
    session.currentUser.mockResolvedValue({ publicMetadata: { role: "attendee" } });

    await expect(checkoutHardwareItem(appId, itemId)).rejects.toThrow("403");
    expect(session.update).not.toHaveBeenCalled();
  });

  it("rejects when item is out of stock (atomic count > 0 guard)", async () => {
    session.updatedItemRows = [];

    const res = await checkoutHardwareItem(appId, itemId);

    expect(res.ok).toBe(false);
    expect(session.insert).not.toHaveBeenCalled();
  });

  it("decrements stock, inserts checkout + log, and warns if not checked in", async () => {
    session.borrowerRows = [{ ...checkedInBorrower, checkedInAt: null }];

    const res = await checkoutHardwareItem(appId, itemId);

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.warning).toMatch(/not been checked in/i);
    }
    expect(session.insert).toHaveBeenCalledTimes(2);
    expect(session.revalidatePath).toHaveBeenCalledWith("/organizer/hardware");
  });
});

describe("returnHardwareCheckout", () => {
  it("deletes checkout, increments stock, and logs return", async () => {
    session.updatedItemRows = [{ id: itemId, name: "Arduino Uno", count: 15 }];

    const res = await returnHardwareCheckout(checkoutId);

    expect(res.ok).toBe(true);
    expect(session.delete).toHaveBeenCalledTimes(1);
    expect(session.update).toHaveBeenCalledTimes(1);
    expect(session.insert).toHaveBeenCalledTimes(1);
  });

  it("handles double-return gracefully without incrementing stock", async () => {
    session.deletedCheckoutRows = [];

    const res = await returnHardwareCheckout(checkoutId);

    expect(res.ok).toBe(false);
    expect(session.update).not.toHaveBeenCalled();
  });
});
