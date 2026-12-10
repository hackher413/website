"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import type { IDetectedBarcode } from "@yudiel/react-qr-scanner";

import {
  checkoutHardwareItem,
  lookupHardwareBorrower,
  returnHardwareCheckout,
  type ActiveCheckoutRow,
  type BorrowerSummary,
  type CheckoutActionResult,
} from "@/app/(site)/organizer/hardware/checkout-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { HardwareItem } from "@/db/schema";
import { formatApplicationTimestamp } from "@/lib/applications/display";
import { cn } from "@/lib/utils";

const CameraScanner = dynamic(
  () => import("@yudiel/react-qr-scanner").then((mod) => mod.Scanner),
  { ssr: false, loading: () => <p className="text-sm text-muted-foreground">Starting camera...</p> },
);

const DUPLICATE_SCAN_WINDOW_MS = 4000;

function borrowerName(b: Pick<BorrowerSummary, "firstName" | "lastName" | "email">) {
  return [b.firstName, b.lastName].filter(Boolean).join(" ") || b.email;
}

type HardwareCheckoutDeskProps = {
  items: HardwareItem[];
};

export function HardwareCheckoutDesk({ items }: HardwareCheckoutDeskProps) {
  const [query, setQuery] = React.useState("");
  const [itemFilter, setItemFilter] = React.useState("");
  const [cameraOn, setCameraOn] = React.useState(false);
  const [borrower, setBorrower] = React.useState<BorrowerSummary | null>(null);
  const [candidates, setCandidates] = React.useState<BorrowerSummary[] | null>(null);
  const [activeLoans, setActiveLoans] = React.useState<ActiveCheckoutRow[]>([]);
  const [feedback, setFeedback] = React.useState<CheckoutActionResult | null>(null);
  const [isPending, startTransition] = React.useTransition();
  const lastScan = React.useRef<{ code: string; at: number } | null>(null);

  const availableItems = React.useMemo(() => {
    const q = itemFilter.trim().toLowerCase();
    return items
      .filter((item) => item.count > 0)
      .filter((item) => {
        if (!q) return true;
        const bin = item.binNumber != null ? `bin ${item.binNumber}` : "";
        return (
          item.name.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          bin.includes(q)
        );
      })
      .slice(0, 12);
  }, [items, itemFilter]);

  function runLookup(raw: string) {
    startTransition(async () => {
      const res = await lookupHardwareBorrower(raw);
      if (!res.ok) {
        setFeedback({ ok: false, error: res.error });
        setBorrower(null);
        setCandidates(null);
        setActiveLoans([]);
        return;
      }
      setFeedback(null);
      if ("borrower" in res) {
        setBorrower(res.borrower);
        setActiveLoans(res.activeLoans);
        setCandidates(null);
      } else {
        setBorrower(null);
        setActiveLoans([]);
        setCandidates(res.candidates);
      }
    });
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!query.trim()) return;
    runLookup(query);
  }

  function handleCameraScan(codes: IDetectedBarcode[]) {
    const raw = codes[0]?.rawValue;
    if (!raw) return;
    const now = Date.now();
    const last = lastScan.current;
    if (last && last.code === raw && now - last.at < DUPLICATE_SCAN_WINDOW_MS) return;
    lastScan.current = { code: raw, at: now };
    setQuery("");
    runLookup(raw);
  }

  function handleCheckout(hardwareItemId: string) {
    if (!borrower) return;
    startTransition(async () => {
      const res = await checkoutHardwareItem(borrower.id, hardwareItemId);
      setFeedback(res);
      if (res.ok) {
        const refreshed = await lookupHardwareBorrower(borrower.id);
        if (refreshed.ok && "borrower" in refreshed) {
          setActiveLoans(refreshed.activeLoans);
        }
      }
    });
  }

  function handleReturn(checkoutId: string) {
    if (!borrower) return;
    startTransition(async () => {
      const res = await returnHardwareCheckout(checkoutId);
      setFeedback(res);
      if (res.ok) {
        const refreshed = await lookupHardwareBorrower(borrower.id);
        if (refreshed.ok && "borrower" in refreshed) {
          setActiveLoans(refreshed.activeLoans);
        }
      }
    });
  }

  return (
    <div className="flex flex-col gap-5 rounded-xl border border-border bg-muted/20 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Checkout desk</h2>
          <p className="text-sm text-muted-foreground">
            Scan an attendee&apos;s Hive Admit QR code once to check out or return items.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/organizer/hardware/checkouts">View all checked-out items</Link>
        </Button>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-3">
        <div className="flex min-w-56 flex-1 flex-col gap-1.5">
          <Label htmlFor="desk-attendee">Scan QR code or search attendee</Label>
          <Input
            id="desk-attendee"
            type="text"
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Scan QR or type name / email"
            className="h-9 bg-background"
          />
        </div>
        <Button type="submit" size="lg" disabled={isPending || !query.trim()}>
          {isPending ? "Working..." : "Find attendee"}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="lg"
          onClick={() => setCameraOn((on) => !on)}
        >
          {cameraOn ? "Stop camera" : "Scan with camera"}
        </Button>
      </form>

      {cameraOn ? (
        <div className="aspect-square w-full max-w-xs overflow-hidden rounded-lg border border-border">
          <CameraScanner
            onScan={handleCameraScan}
            onError={() =>
              setFeedback({
                ok: false,
                error: "Camera unavailable. Use a USB scanner or search by name/email.",
              })
            }
            paused={isPending}
          />
        </div>
      ) : null}

      {feedback ? (
        <div
          role={feedback.ok ? "status" : "alert"}
          className={cn(
            "rounded-lg border p-3 text-sm",
            feedback.ok
              ? "border-emerald-700/30 bg-emerald-50 text-emerald-900"
              : "border-destructive/30 bg-destructive/5 text-destructive",
          )}
        >
          <p>{feedback.ok ? feedback.message : feedback.error}</p>
          {feedback.ok && feedback.warning ? (
            <p className="mt-1 font-medium text-amber-900">{feedback.warning}</p>
          ) : null}
        </div>
      ) : null}

      {candidates ? (
        <ul className="divide-y divide-border rounded-lg border border-border bg-background">
          {candidates.map((c) => (
            <li
              key={c.id}
              className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"
            >
              <div>
                <span className="font-medium text-foreground">{borrowerName(c)}</span>
                <span className="ml-2 text-muted-foreground">{c.email}</span>
              </div>
              <Button
                type="button"
                size="xs"
                variant="outline"
                disabled={isPending}
                onClick={() => runLookup(c.id)}
              >
                Select
              </Button>
            </li>
          ))}
        </ul>
      ) : null}

      {borrower ? (
        <div className="flex flex-col gap-5 rounded-lg border border-border bg-background p-4">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
            <div>
              <p className="text-base font-semibold text-foreground">
                {borrowerName(borrower)}
              </p>
              <p className="text-sm text-muted-foreground">{borrower.email}</p>
              {!borrower.checkedInAt ? (
                <p className="mt-1 text-xs font-medium text-amber-800">
                  Not checked in at event yet
                </p>
              ) : (
                <p className="mt-1 text-xs text-emerald-800">
                  Checked in {formatApplicationTimestamp(borrower.checkedInAt)}
                </p>
              )}
            </div>
            <Button
              type="button"
              size="xs"
              variant="ghost"
              onClick={() => {
                setBorrower(null);
                setActiveLoans([]);
                setQuery("");
              }}
            >
              Clear attendee
            </Button>
          </div>

          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium text-foreground">
              Currently checked out ({activeLoans.length})
            </p>
            {activeLoans.length === 0 ? (
              <p className="text-sm text-muted-foreground">No active hardware loans.</p>
            ) : (
              <ul className="divide-y divide-border border-y border-border">
                {activeLoans.map((loan) => (
                  <li
                    key={loan.checkoutId}
                    className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm"
                  >
                    <div>
                      <Link
                        href={`/hardware/${loan.hardwareItemId}`}
                        className="font-medium text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground"
                      >
                        {loan.itemName}
                      </Link>
                      <span className="ml-2 text-muted-foreground">
                        {loan.itemBinNumber != null ? `Bin ${loan.itemBinNumber}` : loan.itemCategory}
                      </span>
                    </div>
                    <Button
                      type="button"
                      size="xs"
                      variant="outline"
                      disabled={isPending}
                      onClick={() => handleReturn(loan.checkoutId)}
                    >
                      Return
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="desk-item-filter">Check out an item</Label>
            <Input
              id="desk-item-filter"
              type="search"
              value={itemFilter}
              onChange={(e) => setItemFilter(e.target.value)}
              placeholder="Filter available items by name, category, or bin..."
              className="h-9"
            />
            {availableItems.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No in-stock items match that filter.
              </p>
            ) : (
              <ul className="divide-y divide-border border-y border-border">
                {availableItems.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm"
                  >
                    <div className="min-w-0">
                      <span className="font-medium text-foreground">{item.name}</span>
                      <span className="ml-2 text-muted-foreground">
                        {item.binNumber != null ? `Bin ${item.binNumber} · ` : ""}
                        {item.count} available
                      </span>
                    </div>
                    <Button
                      type="button"
                      size="xs"
                      disabled={isPending}
                      onClick={() => handleCheckout(item.id)}
                    >
                      Check out
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
