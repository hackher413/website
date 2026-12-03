"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import {
  flagApplication,
  updateApplicationStatus,
} from "@/app/(site)/organizer/apps/actions";
import type { DecisionStatus } from "@/lib/applications/review-status";

type Props = {
  clerkUserId: string;
  flagged: boolean;
  status: string;
  applicantName?: string;
};

export function ApplicationDecisionActions({
  clerkUserId,
  flagged,
  status,
  applicantName,
}: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const who = applicantName?.trim() || "this applicant";

  function run(action: () => Promise<void>) {
    setError(null);
    startTransition(async () => {
      try {
        await action();
        router.refresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Action failed.");
      }
    });
  }

  function setStatus(next: DecisionStatus) {
    const label = next === "accepted" ? "Accept" : "Deny";
    if (!window.confirm(`${label} ${who}?`)) return;
    run(() => updateApplicationStatus(next, clerkUserId));
  }

  function toggleFlag() {
    const label = flagged ? "Unflag" : "Flag";
    if (!window.confirm(`${label} ${who}?`)) return;
    run(() => flagApplication(clerkUserId));
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          className="min-w-28"
          variant="secondary"
          disabled={pending || status === "accepted"}
          onClick={() => setStatus("accepted")}
        >
          Accept
        </Button>
        <Button
          className="min-w-28"
          variant="destructive"
          disabled={pending || status === "denied"}
          onClick={() => setStatus("denied")}
        >
          Deny
        </Button>
        <Button
          className="min-w-28"
          variant="default"
          disabled={pending}
          onClick={toggleFlag}
        >
          {flagged ? "Unflag" : "Flag"}
        </Button>
      </div>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
