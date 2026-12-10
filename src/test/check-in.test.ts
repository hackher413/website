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
  returning: vi.fn(),
  revalidatePath: vi.fn(),
  selectRows: [] as Record<string, unknown>[],
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth: { protect: session.protect },
  currentUser: session.currentUser,
}));
vi.mock("next/navigation", () => ({
  forbidden: () => {
    throw new Error("403");
  },
}));
vi.mock("next/cache", () => ({
  revalidatePath: session.revalidatePath,
}));
vi.mock("@/db", () => ({
  db: {
    select: session.select,
    update: session.update,
  },
}));

import {
  checkInApplication,
  undoCheckIn,
} from "@/app/(site)/organizer/check-in/actions";
import { parseCheckInCode } from "@/lib/check-in/code";

const applicationId = "11111111-1111-4111-8111-111111111111";

const acceptedPriya = {
  id: applicationId,
  firstName: "Priya",
  lastName: "Patel",
  email: "priya@example.edu",
  status: "accepted",
  checkedInAt: null,
  checkedInBy: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  session.selectRows = [acceptedPriya];
  session.protect.mockResolvedValue({ userId: "user_organizer" });
  session.currentUser.mockResolvedValue({ publicMetadata: { role: "organizer" } });
  session.select.mockReturnValue({ from: session.from });
  session.from.mockReturnValue({ where: session.where });
  session.where.mockReturnValue({ limit: session.limit });
  session.limit.mockImplementation(async () => session.selectRows);
  session.update.mockReturnValue({ set: session.set });
  session.set.mockReturnValue({ where: session.updateWhere });
  session.updateWhere.mockReturnValue({ returning: session.returning });
  session.returning.mockImplementation(async () => [
    { ...acceptedPriya, checkedInAt: new Date("2026-12-10T19:00:00Z"), checkedInBy: "user_organizer" },
  ]);
});

describe("parseCheckInCode", () => {
  it("accepts an application UUID, ignoring whitespace and case", () => {
    expect(parseCheckInCode(`  ${applicationId.toUpperCase()}\n`)).toBe(applicationId);
  });

  it.each([
    "",
    "priya@example.edu",
    "Priya Patel",
    "11111111-1111-4111-8111-11111111111", // one digit short
    `https://example.com/${applicationId}`,
  ])("rejects non-code input %j", (raw) => {
    expect(parseCheckInCode(raw)).toBeNull();
  });
});

describe("checkInApplication", () => {
  it("rejects a scan that is not a check-in code without touching the database", async () => {
    const outcome = await checkInApplication("not-a-code");

    expect(outcome.ok).toBe(false);
    expect(session.select).not.toHaveBeenCalled();
    expect(session.update).not.toHaveBeenCalled();
  });

  it("refuses applicants who are not accepted", async () => {
    session.selectRows = [{ ...acceptedPriya, status: "denied" }];

    const outcome = await checkInApplication(applicationId);

    expect(outcome.ok).toBe(false);
    expect(session.update).not.toHaveBeenCalled();
  });

  it("checks in an accepted applicant and records the organizer", async () => {
    const outcome = await checkInApplication(applicationId);

    expect(outcome).toMatchObject({ ok: true, alreadyCheckedIn: false });
    expect(session.set).toHaveBeenCalledWith({
      checkedInAt: expect.any(Date),
      checkedInBy: "user_organizer",
    });
    expect(session.revalidatePath).toHaveBeenCalledWith("/organizer/check-in");
  });

  it("does not overwrite an existing check-in", async () => {
    session.selectRows = [
      {
        ...acceptedPriya,
        checkedInAt: new Date("2026-12-10T18:00:00Z"),
        checkedInBy: "user_first_desk",
      },
    ];

    const outcome = await checkInApplication(applicationId);

    expect(outcome).toMatchObject({ ok: true, alreadyCheckedIn: true });
    expect(session.update).not.toHaveBeenCalled();
  });

  it("blocks non-organizers before any lookup", async () => {
    session.currentUser.mockResolvedValue({ publicMetadata: { role: "attendee" } });

    await expect(checkInApplication(applicationId)).rejects.toThrow("403");
    expect(session.select).not.toHaveBeenCalled();
  });
});

describe("undoCheckIn", () => {
  it("clears both check-in fields", async () => {
    const outcome = await undoCheckIn(applicationId);

    expect(outcome.ok).toBe(true);
    expect(session.set).toHaveBeenCalledWith({ checkedInAt: null, checkedInBy: null });
    expect(session.revalidatePath).toHaveBeenCalledWith("/organizer/check-in");
  });
});
