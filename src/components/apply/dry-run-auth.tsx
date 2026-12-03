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
    <div className="flex w-full max-w-md flex-col items-stretch gap-6">
      <Show when="signed-in">
        <div className="flex flex-col gap-3">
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
          <div className="flex flex-col gap-4">
            <SignUp
              forceRedirectUrl={FORM_HREF}
              signInUrl={`${applicationsDryRunHref}?mode=sign-in`}
              fallbackRedirectUrl={FORM_HREF}
            />
            <p className="text-center text-sm text-muted-foreground">
              Already have an account?{" "}
              <Link
                href="?mode=sign-in"
                className="underline underline-offset-4 hover:text-foreground"
              >
                Sign in
              </Link>
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <SignIn
              forceRedirectUrl={FORM_HREF}
              signUpUrl={`${applicationsDryRunHref}?mode=sign-up`}
              signUpForceRedirectUrl={FORM_HREF}
              fallbackRedirectUrl={FORM_HREF}
            />
            <p className="text-center text-sm text-muted-foreground">
              Need an account?{" "}
              <Link
                href="?mode=sign-up"
                className="underline underline-offset-4 hover:text-foreground"
              >
                Create one
              </Link>
            </p>
          </div>
        )}
      </Show>
    </div>
  );
}
