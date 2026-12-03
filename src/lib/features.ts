/**
 * Feature flags for gradual rollout.
 *
 * `NEXT_PUBLIC_VERCEL_ENV` is set by Vercel at build time
 * (`production` | `preview` | `development`). Unset on plain localhost.
 */

/** Sign-in / account UI - localhost + Preview only until applications launch. */
export const authUiEnabled =
  process.env.NEXT_PUBLIC_VERCEL_ENV !== "production";

/**
 * Temporary team dry-run: secret URL unlocks auth pages + apply submit without
 * flipping `APPLICATIONS_OPEN`. Teardown before public launch: set to `false`.
 */
export const applicationsDryRunEnabled = true;

/** Obscure path segment under `/apply`. Share only with the organizing team. */
export const applicationsDryRunSlug = "organizer-test";

export const applicationsDryRunHref = `/apply/${applicationsDryRunSlug}`;

/** Cookie set when someone visits the dry-run URL. */
export const applicationsDryRunCookieName = "hh413_apps_dry_run";
export const applicationsDryRunCookieValue = "1";

/** Auth routes work on production while the dry-run window is open. */
export const authRoutesEnabled = authUiEnabled || applicationsDryRunEnabled;
