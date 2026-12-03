import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";

import { DryRunAuth } from "@/components/apply/dry-run-auth";
import { PageHeader } from "@/components/content";
import { Section } from "@/components/layout";
import { isApplicationsDryRunSession } from "@/lib/applications/dry-run";
import {
  applicationsDryRunEnabled,
  applicationsDryRunHref,
} from "@/lib/features";

export const metadata: Metadata = {
  title: "Team apply preview",
  description: "Organizing-team dry-run for Hack(H)er413 applications.",
  robots: { index: false, follow: false },
};

type PageProps = {
  params: Promise<{ rest?: string[] }>;
  searchParams: Promise<{ ready?: string; mode?: string }>;
};

/**
 * Secret team entry: stamps a dry-run cookie, hosts Clerk sign-in/up, then
 * sends organizers into `/apply/form` while public applications stay closed.
 *
 * Catch-all `[[...rest]]` is required so Clerk path routing can land on
 * `/apply/organizer-test/sso-callback` after Google OAuth (new accounts).
 */
export default async function ApplicationsDryRunPage({
  params,
  searchParams,
}: PageProps) {
  if (!applicationsDryRunEnabled) {
    notFound();
  }

  const { rest } = await params;
  const query = await searchParams;
  const hasCookie = await isApplicationsDryRunSession();
  const isClerkInternalPath = Boolean(rest?.length);

  if (!hasCookie && query.ready !== "1" && !isClerkInternalPath) {
    redirect(`${applicationsDryRunHref}/claim`);
  }

  return (
    <>
      <PageHeader
        title="Team apply preview"
        lead="Private dry-run for organizers. Create an account, submit a test application, then check the organizer queue."
      />

      <Section spacing="md" className="pt-4 sm:pt-8">
        <div className="mx-auto flex max-w-md flex-col items-center gap-6">
          {!hasCookie && query.ready === "1" ? (
            <p
              role="status"
              className="w-full rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground text-pretty"
            >
              Cookies look blocked in this browser, so submit may stay closed.
              Allow cookies for this site and reopen the link.
            </p>
          ) : (
            <p className="w-full text-sm text-muted-foreground text-pretty">
              Public apply CTAs stay closed. This URL unlocks sign-in and
              submit for anyone who has it - do not post it publicly.
            </p>
          )}

          <Suspense
            fallback={
              <p className="text-sm text-muted-foreground">Loading account…</p>
            }
          >
            <DryRunAuth />
          </Suspense>
        </div>
      </Section>
    </>
  );
}
