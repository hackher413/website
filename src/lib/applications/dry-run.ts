import { cookies } from "next/headers";

import { applyStatus } from "@/content/apply";
import {
  applicationsDryRunCookieName,
  applicationsDryRunCookieValue,
  applicationsDryRunEnabled,
} from "@/lib/features";

const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

/** True when the request carries a valid dry-run cookie and the flag is on. */
export async function isApplicationsDryRunSession(): Promise<boolean> {
  if (!applicationsDryRunEnabled) return false;

  try {
    const store = await cookies();
    return (
      store.get(applicationsDryRunCookieName)?.value ===
      applicationsDryRunCookieValue
    );
  } catch {
    return false;
  }
}

/**
 * Public launch OR an active dry-run cookie.
 * Use for form enablement and server-side submit checks.
 */
export async function applicationsSubmissionsOpen(): Promise<boolean> {
  if (applyStatus.isOpen) return true;
  return isApplicationsDryRunSession();
}

/** Cookie options for the dry-run claim route. */
export function applicationsDryRunCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: COOKIE_MAX_AGE_SECONDS,
  };
}
