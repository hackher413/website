"use client";

import { Show, SignIn, SignUp } from "@clerk/nextjs";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

import { Button } from "@/components/ui/button";
import { applicationsDryRunHref } from "@/lib/features";

const FORM_HREF = "/apply/form";

/**
 * Auth + continue CTAs for the team dry-run landing page.
 * Keeps production navbar auth hidden; this page hosts Clerk directly.
 */
export function DryRunAuth() {
  const searchParams = useSearchParams();
  const mode = searchParams.get("mode");
  const showSignUp = mode === "sign-up";

  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center gap-6">
      <Show when="signed-in">
        <div className="flex w-full flex-col gap-3">
          <Button asChild size="xl" variant="honey">
            <Link href={FORM_HREF}>Start application</Link>
          </Button>
          <p className="text-sm text-muted-foreground text-pretty">
            You&apos;re signed in. Submissions from this dry-run go to the live
            queue - use a test email you can access.
          </p>
        </div>
      </Show>

      <Show when="signed-out">
        {showSignUp ? (
          <SignUp
            forceRedirectUrl={FORM_HREF}
            signInUrl={`${applicationsDryRunHref}?mode=sign-in`}
            fallbackRedirectUrl={FORM_HREF}
          />
        ) : (
          <SignIn
            forceRedirectUrl={FORM_HREF}
            signUpUrl={`${applicationsDryRunHref}?mode=sign-up`}
            signUpForceRedirectUrl={FORM_HREF}
            fallbackRedirectUrl={FORM_HREF}
          />
        )}
      </Show>
    </div>
  );
}
