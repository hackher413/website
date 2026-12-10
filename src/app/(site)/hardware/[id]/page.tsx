import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import {
  fetchHardwareItemDetail,
  returnHardwareCheckout,
} from "@/app/(site)/organizer/hardware/checkout-actions";
import { PageHeader } from "@/components/content";
import { Section } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { formatApplicationTimestamp } from "@/lib/applications/display";
import { requireOrganizer } from "@/lib/auth";
import { hardwareCheckoutEnabled } from "@/lib/features";

export const metadata: Metadata = {
  title: "Hardware item",
  robots: { index: false, follow: false },
};

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function HardwareItemDetailPage({ params }: PageProps) {
  if (!hardwareCheckoutEnabled) {
    notFound();
  }

  await requireOrganizer();
  const { id } = await params;
  const { item, activeCheckouts, logs } = await fetchHardwareItemDetail(id);

  async function handleReturn(formData: FormData) {
    "use server";
    const checkoutId = String(formData.get("checkoutId") ?? "");
    if (checkoutId) {
      await returnHardwareCheckout(checkoutId);
    }
  }

  return (
    <>
      <PageHeader
        title={item.name}
        lead={`${item.category}${item.binNumber != null ? ` · Bin ${item.binNumber}` : ""}`}
      />

      <Section spacing="md" className="pt-4 sm:pt-8">
        <div className="flex max-w-4xl flex-col gap-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <dl className="flex flex-wrap gap-6 text-sm">
              <div>
                <dt className="text-muted-foreground">Available</dt>
                <dd className="mt-0.5 text-lg font-semibold tabular-nums text-foreground">
                  {item.count}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Checked out</dt>
                <dd className="mt-0.5 text-lg font-semibold tabular-nums text-foreground">
                  {activeCheckouts.length}
                </dd>
              </div>
              {item.notes ? (
                <div>
                  <dt className="text-muted-foreground">Notes</dt>
                  <dd className="mt-0.5 font-medium text-foreground">{item.notes}</dd>
                </div>
              ) : null}
            </dl>
            <Button asChild variant="outline" size="sm">
              <Link href="/organizer/hardware">Back to inventory</Link>
            </Button>
          </div>

          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold text-foreground">
              Currently checked out ({activeCheckouts.length})
            </h2>
            {activeCheckouts.length === 0 ? (
              <p className="border-y border-border py-4 text-sm text-muted-foreground">
                No one currently has this item checked out.
              </p>
            ) : (
              <ul className="divide-y divide-border border-y border-border">
                {activeCheckouts.map((row) => (
                  <li
                    key={row.checkoutId}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                  >
                    <div>
                      <p className="font-medium text-foreground">
                        {[row.attendeeFirstName, row.attendeeLastName].filter(Boolean).join(" ") ||
                          row.attendeeEmail}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {row.attendeeEmail} · {formatApplicationTimestamp(row.createdAt)}
                      </p>
                    </div>
                    <form action={handleReturn}>
                      <input type="hidden" name="checkoutId" value={row.checkoutId} />
                      <Button type="submit" size="xs" variant="outline">
                        Return
                      </Button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold text-foreground">Checkout log</h2>
            {logs.length === 0 ? (
              <p className="border-y border-border py-4 text-sm text-muted-foreground">
                No checkout history for this item yet.
              </p>
            ) : (
              <div className="overflow-x-auto border-y border-border">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th className="py-2 pr-4 font-medium">Time</th>
                      <th className="py-2 pr-4 font-medium">Attendee</th>
                      <th className="py-2 pr-4 font-medium">Action</th>
                      <th className="py-2 font-medium">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {logs.map((log) => (
                      <tr key={log.id}>
                        <td className="py-2 pr-4 text-muted-foreground">
                          {formatApplicationTimestamp(log.createdAt)}
                        </td>
                        <td className="py-2 pr-4 text-foreground">
                          {log.attendeeName ?? log.attendeeEmail ?? "—"}
                        </td>
                        <td className="py-2 pr-4 font-medium text-foreground">
                          {log.action === "checked_out"
                            ? "Checked out"
                            : log.action === "returned"
                              ? "Returned"
                              : log.action}
                        </td>
                        <td className="py-2 text-muted-foreground">{log.message ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </Section>
    </>
  );
}
