const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The check-in QR code encodes the applicant's `applications.id` (UUID) and
 * nothing else. Scanners can add whitespace, so trim before validating.
 * Returns the normalized id, or null when the text is not a check-in code.
 */
export function parseCheckInCode(raw: string): string | null {
  const value = raw.trim();
  return UUID_PATTERN.test(value) ? value.toLowerCase() : null;
}
