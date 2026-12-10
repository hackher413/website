import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import {
  fetchAllActiveCheckouts,
  returnHardwareCheckout,
} from "@/app/(site)/organizer/hardware/checkout-actions";
import { PageHeader } from "@/components/content";
import { Section } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatApplicationTimestamp } from "@/lib/applications/display";
import { requireOrganizer } from "@/lib/auth";
import { hardwareCheckoutEnabled } from "@/lib/features";

export const metadata: Metadata = {
  title: "Checked-out hardware",
  description: "All active hardware loans for end-of-event recovery.",
  robots: { index: false, follow: false },
};

type PageProps = {
  searchParams: Promise<{ q?: string | string[] }>;
};

export default async function AllCheckedOutHardwarePage({ searchParams }: PageProps) {
  if (!hardwareCheckoutEnabled) {
    notFound();
  }

  await requireOrganizer();
  const params = await searchParams;
  const query = (typeof params.q === "string" ? params.q : "").trim();
  const checkouts = await fetchAllActiveCheckouts(query);

  async function handleReturn(formData: FormData) {
    "use server";
    const id = String(formData.get("checkoutId") ?? "");
    if (id) {
      await returnHardwareCheckout(id);
    }
  }

  return (
    <>
      <PageHeader
        title="Checked-out hardware"
        lead="All active loans currently out with attendees."
      />

      <Section spacing="md" className="pt-4 sm:pt-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground tabular-nums">
            {checkouts.length} active loan{checkouts.length === 1 ? "" : "s"}
            {query ? ` matching “${query}”` : ""}
          </p>
          <Button asChild variant="outline" size="sm">
            <Link href="/organizer/hardware">Back to inventory &amp; desk</Link>
          </Button>
        </div>

        <form
          action="/organizer/hardware/checkouts"
          method="get"
          className="mb-6 flex flex-wrap items-end gap-3"
        >
          <div className="flex min-w-56 flex-1 flex-col gap-1.5 sm:max-w-md">
            <Label htmlFor="checkouts-search">Filter by attendee or item</Label>
            <Input
              id="checkouts-search"
              name="q"
              type="search"
              defaultValue={query}
              placeholder="Name, email, or item"
              className="h-9"
            />
          </div>
          <Button type="submit" size="lg">
            Search
          </Button>
          {query ? (
            <Button asChild variant="outline" size="lg">
              <Link href="/organizer/hardware/checkouts">Clear</Link>
            </Button>
          ) : null}
        </form>

        {checkouts.length === 0 ? (
          <p className="border-y border-border py-8 text-sm text-muted-foreground">
            {query ? "No active loans match that search." : "No hardware is currently checked out."}
          </p>
        ) : (
          <div className="overflow-x-auto border-y border-border">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="py-2.5 pr-4 font-medium">Item</th>
                  <th className="py-2.5 pr-4 font-medium">Bin</th>
                  <th className="py-2.5 pr-4 font-medium">Attendee</th>
                  <th className="py-2.5 pr-4 font-medium">Checked out</th>
                  <th className="py-2.5 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {checkouts.map((row) => (
                  <tr key={row.checkoutId}>
                    <td className="py-2.5 pr-4 font-medium text-foreground">
                      <Link
                        href={`/hardware/${row.hardwareItemId}`}
                        className="underline decoration-border underline-offset-4 hover:decoration-foreground"
                      >
                        {row.itemName}
                      </Link>
                    </td>
                    <td className="py-2.5 pr-4 tabular-nums text-muted-foreground">
                      {row.itemBinNumber != null ? `Bin ${row.itemBinNumber}` : "—"}
                    </td>
                    <td className="py-2.5 pr-4">
                      <div className="font-medium text-foreground">
                        {[row.attendeeFirstName, row.attendeeLastName].filter(Boolean).join(" ") ||
                          row.attendeeEmail}
                      </div>
                      <div className="text-xs text-muted-foreground">{row.attendeeEmail}</div>
                    </td>
                    <td className="py-2.5 pr-4 text-muted-foreground">
                      {formatApplicationTimestamp(row.createdAt)}
                    </td>
                    <td className="py-2.5 text-right">
                      <form action={handleReturn}>
                        <input type="hidden" name="checkoutId" value={row.checkoutId} />
                        <Button type="submit" size="xs" variant="outline">
                          Return
                        </Button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>
    </>
  );
}
