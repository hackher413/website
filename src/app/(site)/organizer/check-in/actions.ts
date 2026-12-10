"use server";

import { and, asc, count, eq, ilike, isNull, or, type SQL } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { db } from "@/db";
import { applications, type ApplicationStatus } from "@/db/schema";
import { requireOrganizer } from "@/lib/auth";
import { parseCheckInCode } from "@/lib/check-in/code";

const SEARCH_LIMIT = 20;
const CHECK_IN_PATH = "/organizer/check-in";
const NOT_FOUND = "No application matches that code.";

const applicantColumns = {
  id: applications.id,
  firstName: applications.firstName,
  lastName: applications.lastName,
  email: applications.email,
  status: applications.status,
  checkedInAt: applications.checkedInAt,
  checkedInBy: applications.checkedInBy,
};

export type CheckInApplicant = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  status: ApplicationStatus;
  checkedInAt: Date | null;
  checkedInBy: string | null;
};

export type CheckInResult =
  | { ok: true; applicant: CheckInApplicant; alreadyCheckedIn: boolean }
  | { ok: false; error: string };

function displayName(applicant: Pick<CheckInApplicant, "firstName" | "lastName" | "email">) {
  return [applicant.firstName, applicant.lastName].filter(Boolean).join(" ") || applicant.email;
}

async function findApplicant(applicationId: string): Promise<CheckInApplicant | undefined> {
  const [row] = await db
    .select(applicantColumns)
    .from(applications)
    .where(eq(applications.id, applicationId))
    .limit(1);
  return row;
}

/**
 * Check an accepted applicant in at the event. Idempotent: scanning an
 * already checked-in QR code reports the original check-in instead of
 * overwriting who checked them in and when.
 */
export async function checkInApplication(rawCode: string): Promise<CheckInResult> {
  const organizer = await requireOrganizer();

  const applicationId = parseCheckInCode(rawCode);
  if (!applicationId) {
    return { ok: false, error: "That isn't a Hack(H)er413 check-in code." };
  }

  const applicant = await findApplicant(applicationId);
  if (!applicant) {
    return { ok: false, error: NOT_FOUND };
  }
  if (applicant.status !== "accepted") {
    return {
      ok: false,
      error: `${displayName(applicant)} isn't accepted, so they can't check in.`,
    };
  }
  if (applicant.checkedInAt) {
    return { ok: true, applicant, alreadyCheckedIn: true };
  }

  // Conditional write so two organizers scanning at once can't both "win".
  const [updated] = await db
    .update(applications)
    .set({ checkedInAt: new Date(), checkedInBy: organizer.userId })
    .where(
      and(
        eq(applications.id, applicationId),
        eq(applications.status, "accepted"),
        isNull(applications.checkedInAt),
      ),
    )
    .returning(applicantColumns);

  revalidatePath(CHECK_IN_PATH);

  if (updated) {
    return { ok: true, applicant: updated, alreadyCheckedIn: false };
  }

  const latest = await findApplicant(applicationId);
  if (!latest) {
    return { ok: false, error: NOT_FOUND };
  }
  return { ok: true, applicant: latest, alreadyCheckedIn: true };
}

/** Clear a check-in, for when the wrong person was scanned. */
export async function undoCheckIn(rawCode: string): Promise<CheckInResult> {
  await requireOrganizer();

  const applicationId = parseCheckInCode(rawCode);
  if (!applicationId) {
    return { ok: false, error: "That isn't a Hack(H)er413 check-in code." };
  }

  const [updated] = await db
    .update(applications)
    .set({ checkedInAt: null, checkedInBy: null })
    .where(eq(applications.id, applicationId))
    .returning(applicantColumns);

  if (!updated) {
    return { ok: false, error: NOT_FOUND };
  }

  revalidatePath(CHECK_IN_PATH);
  return { ok: true, applicant: updated, alreadyCheckedIn: false };
}

/** Name/email lookup for applicants who can check in (accepted only). */
export async function searchAcceptedApplicants(query: string): Promise<CheckInApplicant[]> {
  await requireOrganizer();

  const terms = query.trim().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [];

  const filters: SQL[] = terms.map((term) => {
    // Treat LIKE wildcards as literal characters, same as the applications list.
    const pattern = `%${term.replace(/[\\%_]/g, "\\$&")}%`;
    return or(
      ilike(applications.firstName, pattern),
      ilike(applications.lastName, pattern),
      ilike(applications.email, pattern),
    )!;
  });

  return db
    .select(applicantColumns)
    .from(applications)
    .where(and(eq(applications.status, "accepted"), ...filters))
    .orderBy(asc(applications.lastName), asc(applications.firstName))
    .limit(SEARCH_LIMIT);
}

export async function fetchCheckInStats(): Promise<{ accepted: number; checkedIn: number }> {
  await requireOrganizer();

  const [row] = await db
    .select({
      accepted: count(),
      checkedIn: count(applications.checkedInAt),
    })
    .from(applications)
    .where(eq(applications.status, "accepted"));

  return {
    accepted: Number(row?.accepted ?? 0),
    checkedIn: Number(row?.checkedIn ?? 0),
  };
}
