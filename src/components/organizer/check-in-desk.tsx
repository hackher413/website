"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import type { IDetectedBarcode } from "@yudiel/react-qr-scanner";

import {
  checkInApplication,
  searchAcceptedApplicants,
  undoCheckIn,
  type CheckInApplicant,
  type CheckInResult,
} from "@/app/(site)/organizer/check-in/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatApplicationTimestamp } from "@/lib/applications/display";
import { parseCheckInCode } from "@/lib/check-in/code";
import { cn } from "@/lib/utils";

// Lazy-load the camera scanner so the check-in page stays light for keyboard-only desks.
const CameraScanner = dynamic(
  () => import("@yudiel/react-qr-scanner").then((mod) => mod.Scanner),
  { ssr: false, loading: () => <p className="text-sm text-muted-foreground">Starting camera...</p> },
);

/** Ignore the same QR code for this long so a held-up phone doesn't re-check-in. */
const DUPLICATE_SCAN_WINDOW_MS = 5000;

type CheckInDeskProps = {
  stats: { accepted: number; checkedIn: number };
};

function applicantName(applicant: Pick<CheckInApplicant, "firstName" | "lastName" | "email">) {
  return [applicant.firstName, applicant.lastName].filter(Boolean).join(" ") || applicant.email;
}

export function CheckInDesk({ stats }: CheckInDeskProps) {
  const [query, setQuery] = React.useState("");
  const [cameraOn, setCameraOn] = React.useState(false);
  const [result, setResult] = React.useState<CheckInResult | null>(null);
  const [matches, setMatches] = React.useState<CheckInApplicant[] | null>(null);
  const [isPending, startTransition] = React.useTransition();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const lastScan = React.useRef<{ code: string; at: number } | null>(null);

  /** Keep the search list in sync when a row (or a scanned QR) changes check-in state. */
  function applyOutcome(outcome: CheckInResult) {
    setResult(outcome);
    if (outcome.ok) {
      const updated = outcome.applicant;
      setMatches((prev) =>
        prev ? prev.map((row) => (row.id === updated.id ? updated : row)) : prev,
      );
    }
  }

  function runCheckIn(rawCode: string) {
    startTransition(async () => {
      applyOutcome(await checkInApplication(rawCode));
    });
  }

  function runUndo(applicationId: string) {
    startTransition(async () => {
      applyOutcome(await undoCheckIn(applicationId));
    });
  }

  function runSearch(text: string) {
    startTransition(async () => {
      const found = await searchAcceptedApplicants(text);
      setResult(null);
      setMatches(found);
    });
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = query.trim();
    if (!text) return;

    // Keyboard-wedge scanners type the code and press Enter, so a code goes straight to check-in.
    if (parseCheckInCode(text)) {
      setQuery("");
      runCheckIn(text);
    } else {
      runSearch(text);
    }
    inputRef.current?.focus();
  }

  function handleCameraScan(codes: IDetectedBarcode[]) {
    const raw = codes[0]?.rawValue;
    if (!raw) return;

    const now = Date.now();
    const last = lastScan.current;
    if (last && last.code === raw && now - last.at < DUPLICATE_SCAN_WINDOW_MS) return;
    lastScan.current = { code: raw, at: now };

    if (!parseCheckInCode(raw)) {
      setMatches(null);
      setResult({ ok: false, error: "That QR code isn't a Hack(H)er413 check-in code." });
      return;
    }
    runCheckIn(raw);
  }

  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <p className="text-sm text-muted-foreground tabular-nums">
        {stats.checkedIn} of {stats.accepted} accepted applicants checked in
      </p>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <Label htmlFor="check-in-query">Scan QR code or search by name or email</Label>
        <div className="flex flex-wrap items-center gap-3">
          <Input
            ref={inputRef}
            id="check-in-query"
            name="query"
            type="text"
            autoFocus
            autoComplete="off"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Scan or type a name or email"
            className="h-10 w-full sm:max-w-md"
          />
          <Button type="submit" disabled={isPending || !query.trim()}>
            {isPending ? "Working..." : "Look up"}
          </Button>
        </div>
      </form>

      <div className="flex flex-col gap-3">
        <Button
          type="button"
          variant="outline"
          className="w-fit"
          onClick={() => setCameraOn((on) => !on)}
        >
          {cameraOn ? "Stop camera" : "Scan with camera"}
        </Button>
        {cameraOn ? (
          <div className="aspect-square w-full max-w-sm overflow-hidden rounded-lg border border-border">
            <CameraScanner
              onScan={handleCameraScan}
              onError={() =>
                setResult({
                  ok: false,
                  error: "Camera unavailable. Allow camera access, or use a scanner or search instead.",
                })
              }
              paused={isPending}
            />
          </div>
        ) : null}
      </div>

      {result ? <ResultCard result={result} disabled={isPending} onUndo={runUndo} /> : null}

      {matches ? (
        <MatchList matches={matches} disabled={isPending} onCheckIn={runCheckIn} />
      ) : null}
    </div>
  );
}

function ResultCard({
  result,
  disabled,
  onUndo,
}: {
  result: CheckInResult;
  disabled: boolean;
  onUndo: (applicationId: string) => void;
}) {
  if (!result.ok) {
    return (
      <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
        {result.error}
      </div>
    );
  }

  const { applicant, alreadyCheckedIn } = result;
  const checkedIn = Boolean(applicant.checkedInAt);
  const title = !checkedIn
    ? "Check-in cleared"
    : alreadyCheckedIn
      ? "Already checked in"
      : "Checked in";

  return (
    <div
      role="status"
      className={cn(
        "flex flex-col gap-3 rounded-lg border p-4",
        checkedIn
          ? "border-emerald-700/30 bg-emerald-50"
          : "border-border bg-muted/40",
      )}
    >
      <div>
        <p className="text-sm font-medium text-muted-foreground">{title}</p>
        <p className="text-xl font-bold text-foreground">{applicantName(applicant)}</p>
        <p className="text-sm text-muted-foreground">{applicant.email}</p>
        {applicant.checkedInAt ? (
          <p className="mt-1 text-sm text-foreground">
            {alreadyCheckedIn ? "Checked in at " : "At "}
            {formatApplicationTimestamp(applicant.checkedInAt)}
          </p>
        ) : null}
      </div>
      {checkedIn ? (
        <div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={() => onUndo(applicant.id)}
          >
            Undo check-in
          </Button>
        </div>
      ) : null}
    </div>
  );
}

function MatchList({
  matches,
  disabled,
  onCheckIn,
}: {
  matches: CheckInApplicant[];
  disabled: boolean;
  onCheckIn: (applicationId: string) => void;
}) {
  if (matches.length === 0) {
    return <p className="text-sm text-muted-foreground">No accepted applicants match that search.</p>;
  }

  return (
    <ul className="divide-y divide-border border-y border-border">
      {matches.map((applicant) => {
        const checkedIn = Boolean(applicant.checkedInAt);
        return (
          <li key={applicant.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="font-medium text-foreground">{applicantName(applicant)}</p>
              <p className="truncate text-sm text-muted-foreground">{applicant.email}</p>
            </div>
            {checkedIn ? (
              <span className="text-sm font-medium text-emerald-800">Checked in</span>
            ) : (
              <Button
                type="button"
                size="sm"
                disabled={disabled}
                onClick={() => onCheckIn(applicant.id)}
              >
                Check in
              </Button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
