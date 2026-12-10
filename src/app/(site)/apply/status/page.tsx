import type { Metadata } from "next";
import Link from "next/link";
import { currentUser } from "@clerk/nextjs/server";

import { HiveAdmitTicket } from "@/components/apply/hive-admit-ticket";
import { PageHeader } from "@/components/content";
import { Section } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { statusNextSteps } from "@/content/apply";
import type { ApplicationStatus } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { emailBrand } from "@/lib/emails/chrome";

import { getApplication } from "../actions";

export const metadata: Metadata = {
  title: "Application status",
  description: "See the status of your Hack(H)er413 application.",
  robots: { index: false, follow: false },
};

const STATUS_COPY: Record<
  ApplicationStatus,
  { title: string; lead: string }
> = {
  draft: {
    title: "Application in progress",
    lead: "You have a draft started. Finish and submit when you're ready.",
  },
  submitted: {
    title: "Application submitted",
    lead: "You're in the queue. We review on a rolling basis and will email you when there's an update.",
  },
  accepted: {
    title: "You're in the hive",
    lead: `Welcome to ${emailBrand.name} ${emailBrand.cycleYear}. Your Hive Admit is below - see you soon.`,
  },
  denied: {
    title: "Application update",
    lead: "Thanks for applying. We weren't able to offer you a spot this cycle - we hope you'll stay part of the community.",
  },
  // Legacy rows only - organizers can no longer set waitlisted.
  waitlisted: {
    title: "Application update",
    lead: "Thanks for applying. We weren't able to offer you a spot this cycle - we hope you'll stay part of the community.",
  },
};

function formatSubmittedAt(value: Date | string | null | undefined): string {
  if (!value) return "-";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/New_York",
  }).format(date);
}

function statusLabel(status: ApplicationStatus): string {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

/**
 * Auth-gated apply status. Live status + submitted time from the DB;
 * accepted applicants see the Hive Admit ticket.
 */
export default async function ApplyStatusPage() {
  await requireUser();
  const application = await getApplication();
  const user = await currentUser();

  const status = application?.status ?? "draft";
  const copy = STATUS_COPY[status];
  const firstName =
    application?.firstName?.trim() || user?.firstName?.trim() || "Hacker";
  const lastName =
    application?.lastName?.trim() || user?.lastName?.trim() || undefined;
  // Waitlisted is legacy-only; show the same next steps as denied.
  const nextSteps =
    status === "denied" || status === "waitlisted"
      ? statusNextSteps.denied
      : undefined;

  return (
    <>
      <PageHeader title={copy.title} lead={copy.lead} />

      <Section spacing="md" className="pt-4 sm:pt-8">
        <div className="flex max-w-3xl flex-col gap-8">
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted-foreground">Status</dt>
              <dd className="mt-1 text-lg font-medium text-foreground">
                {application ? statusLabel(status) : "No application yet"}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Submitted</dt>
              <dd className="mt-1 text-lg font-medium text-foreground">
                {formatSubmittedAt(application?.submittedAt)}
              </dd>
            </div>
          </dl>

          {status === "accepted" && application ? (
            <HiveAdmitTicket firstName={firstName} lastName={lastName} />
          ) : null}

          {nextSteps ? (
            <div className="flex flex-col gap-4 border-t border-border pt-6">
              <p className="text-base text-foreground text-pretty">
                {nextSteps.note}
              </p>
              <div className="flex flex-wrap gap-3">
                {nextSteps.actions.map((action) => (
                  <Button
                    key={action.label}
                    asChild
                    size="lg"
                    variant={action.variant ?? "outline"}
                  >
                    {action.external ? (
                      <a
                        href={action.href}
                        {...(action.href.startsWith("http")
                          ? { target: "_blank", rel: "noopener noreferrer" }
                          : {})}
                      >
                        {action.label}
                      </a>
                    ) : (
                      <Link href={action.href}>{action.label}</Link>
                    )}
                  </Button>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-3">
              {status === "draft" ? (
                <Button asChild variant="honey" size="lg">
                  <Link href="/apply/form">Continue application</Link>
                </Button>
              ) : (
                <Button asChild variant="outline" size="lg">
                  <Link href="/apply">Back to apply</Link>
                </Button>
              )}
            </div>
          )}
        </div>
      </Section>
    </>
  );
}
