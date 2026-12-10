import type { Metadata } from "next";

import { PageHeader } from "@/components/content";
import { Section } from "@/components/layout";
import { CheckInDesk } from "@/components/organizer/check-in-desk";
import { requireOrganizer } from "@/lib/auth";

import { fetchCheckInStats } from "@/app/(site)/organizer/check-in/actions";

export const metadata: Metadata = {
  title: "Check-in",
  description: "Check accepted applicants in at the event.",
  robots: { index: false, follow: false },
};

/** Organizer check-in desk: scan an applicant's Hive Admit QR code or search. */
export default async function OrganizerCheckInPage() {
  await requireOrganizer();
  const stats = await fetchCheckInStats();

  return (
    <>
      <PageHeader
        title="Check-in"
        lead="Scan an accepted applicant's Hive Admit QR code, or search by name or email."
      />

      <Section spacing="md" className="pt-4 sm:pt-8">
        <CheckInDesk stats={stats} />
      </Section>
    </>
  );
}
