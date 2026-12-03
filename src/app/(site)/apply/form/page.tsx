import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { ApplyForm } from "@/components/apply/application-form";
import { PageHeader } from "@/components/content";
import { Section } from "@/components/layout";
import { applyPrivacyNote, applyStatus } from "@/content/apply";
import { requireUser } from "@/lib/auth";

import {
  applicationsSubmissionsOpen,
  isApplicationsDryRunSession,
} from "@/lib/applications/dry-run";
import { mapApplicationToFormValues } from "@/lib/applications/map-db-to-form";
import { defaultApplicationValues } from "@/lib/applications/application-schema";

import {
  getApplication,
  saveApplicationDraft,
  submitApplication,
} from "../actions";

export const metadata: Metadata = {
  title: "Application form",
  description: "Start or continue your Hack(H)er413 application.",
  robots: { index: false, follow: false },
};

const SESSION_WARNING =
  "Your answers save automatically as you go. You can leave and come back anytime before you submit.";

/**
 * Auth-gated apply form. Open/closed comes from `applyStatus` (same toggle as
 * marketing CTAs), with an optional team dry-run cookie bypass. Submit is also
 * rejected server-side when closed. Already-submitted apps go to status.
 */
export default async function ApplyFormPage() {
  await requireUser();
  const application = await getApplication();

  if (application && application.status !== "draft") {
    redirect("/apply/status");
  }

  const applicationFormValues = application
    ? mapApplicationToFormValues(application)
    : { ...defaultApplicationValues };

  const submissionsOpen = await applicationsSubmissionsOpen();
  const dryRunSession = await isApplicationsDryRunSession();

  return (
    <>
      <PageHeader
        title="Your application"
        lead={
          submissionsOpen
            ? dryRunSession && !applyStatus.isOpen
              ? "Team dry-run: this submission is real. About ten minutes."
              : "About ten minutes. Answer what you can - everything is validated before it counts."
            : applyStatus.deadline
        }
      />

      <Section spacing="md" className="pt-4 sm:pt-8">
        <ApplyForm
          onSubmit={submitApplication}
          onSaveDraft={saveApplicationDraft}
          defaultValues={applicationFormValues}
          disabled={!submissionsOpen}
          closedMessage={applyStatus.deadline}
          sessionWarning={SESSION_WARNING}
          privacyNote={applyPrivacyNote}
        />
      </Section>
    </>
  );
}
