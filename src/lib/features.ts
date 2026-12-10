/**
 * Feature flags for gradual rollout.
 *
 * `NEXT_PUBLIC_VERCEL_ENV` is set by Vercel at build time
 * (`production` | `preview` | `development`). Unset on plain localhost.
 */

/** Sign-in / account UI - enabled for public applications launch. */
export const authUiEnabled = true;

/**
 * Pre-launch team dry-run: when `true`, an obscure URL unlocks auth pages +
 * apply submit while `APPLICATIONS_OPEN` is `false`. Keep `false` once
 * applications are publicly live.
 */
export const applicationsDryRunEnabled = false;

/** Obscure path segment under `/apply`. Share only with the organizing team. */
export const applicationsDryRunSlug = "organizer-test";

export const applicationsDryRunHref = `/apply/${applicationsDryRunSlug}`;

/** Cookie set when someone visits the dry-run URL. */
export const applicationsDryRunCookieName = "hh413_apps_dry_run";
export const applicationsDryRunCookieValue = "1";

/** Auth routes work on production while the dry-run window is open. */
export const authRoutesEnabled = authUiEnabled || applicationsDryRunEnabled;

/** Hardware inventory & checkout module (attendee catalog + organizer desk). */
export const hardwareCheckoutEnabled = true;
