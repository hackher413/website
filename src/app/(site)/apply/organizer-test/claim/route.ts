import { NextResponse } from "next/server";

import { applicationsDryRunCookieOptions } from "@/lib/applications/dry-run";
import {
  applicationsDryRunCookieName,
  applicationsDryRunCookieValue,
  applicationsDryRunEnabled,
  applicationsDryRunHref,
} from "@/lib/features";

/**
 * Visiting the dry-run landing page redirects here once to stamp the cookie,
 * then returns to the landing URL with `?ready=1`.
 */
export async function GET(request: Request) {
  if (!applicationsDryRunEnabled) {
    return new NextResponse(null, { status: 404 });
  }

  const url = new URL(applicationsDryRunHref, request.url);
  url.searchParams.set("ready", "1");

  const response = NextResponse.redirect(url);
  response.cookies.set(
    applicationsDryRunCookieName,
    applicationsDryRunCookieValue,
    applicationsDryRunCookieOptions(),
  );
  return response;
}
