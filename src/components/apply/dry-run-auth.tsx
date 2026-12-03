"use client";

import {
  AuthenticateWithRedirectCallback,
  Show,
  SignIn,
  SignUp,
} from "@clerk/nextjs";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

import { Button } from "@/components/ui/button";
import { applicationsDryRunHref } from "@/lib/features";

const FORM_HREF = "/apply/form";

/**
 * Auth + continue CTAs for the team dry-run landing page.
 * Keeps production navbar auth hidden; this page hosts Clerk directly.
 *
 * Path routing + catch-all page handle `/sso-callback` after Google OAuth.
 */
export function DryRunAuth() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const mode = searchParams.get("mode");
  const showSignUp = mode === "sign-up";
  const isSsoCallback = pathname?.includes("/sso-callback");

  if (isSsoCallback) {
    return (
      <AuthenticateWithRedirectCallback
        signInForceRedirectUrl={FORM_HREF}
        signUpForceRedirectUrl={FORM_HREF}
        continueSignUpUrl={`${applicationsDryRunHref}?mode=sign-up`}
      />
    );
  }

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
            routing="path"
            path={applicationsDryRunHref}
            forceRedirectUrl={FORM_HREF}
            signInUrl={`${applicationsDryRunHref}?mode=sign-in`}
            fallbackRedirectUrl={FORM_HREF}
          />
        ) : (
          <SignIn
            routing="path"
            path={applicationsDryRunHref}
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
