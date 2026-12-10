import type { Metadata } from "next";
import Link from "next/link";
import { and, asc, desc, eq, ilike, type SQL } from "drizzle-orm";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/content";
import { Section } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { db } from "@/db";
import { hardwareCheckouts, hardwareItems } from "@/db/schema";
import { formatApplicationTimestamp } from "@/lib/applications/display";
import { getCurrentRole, isOrganizerRole, requireUser } from "@/lib/auth";
import { hardwareCheckoutEnabled } from "@/lib/features";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Hardware",
  description: "Browse available Hack(H)er413 hardware and see your checked-out items.",
  robots: { index: false, follow: false },
};

type PageProps = {
  searchParams: Promise<{
    q?: string | string[];
    category?: string | string[];
    bin?: string | string[];
  }>;
};

export default async function HardwareCatalogPage({ searchParams }: PageProps) {
  if (!hardwareCheckoutEnabled) {
    notFound();
  }

  const { userId } = await requireUser();
  const role = await getCurrentRole();
  const isOrganizer = isOrganizerRole(role);

  const params = await searchParams;
  const query = (typeof params.q === "string" ? params.q : "").trim();
  const category = (typeof params.category === "string" ? params.category : "").trim();
  const binRaw = typeof params.bin === "string" ? params.bin.trim() : "";
  const bin = binRaw && /^\d+$/.test(binRaw) ? Number(binRaw) : null;

  const conditions: SQL[] = [];
  if (query) {
    const pattern = `%${query.replace(/[\\%_]/g, "\\$&")}%`;
    conditions.push(ilike(hardwareItems.name, pattern));
  }
  if (category) {
    conditions.push(eq(hardwareItems.category, category));
  }
  if (bin != null) {
    conditions.push(eq(hardwareItems.binNumber, bin));
  }

  const [myLoans, items, allMeta] = await Promise.all([
    db
      .select({
        checkoutId: hardwareCheckouts.id,
        createdAt: hardwareCheckouts.createdAt,
        itemName: hardwareItems.name,
        itemCategory: hardwareItems.category,
        itemBinNumber: hardwareItems.binNumber,
        itemLink: hardwareItems.link,
      })
      .from(hardwareCheckouts)
      .innerJoin(
        hardwareItems,
        eq(hardwareCheckouts.hardwareItemId, hardwareItems.id),
      )
      .where(eq(hardwareCheckouts.clerkUserId, userId))
      .orderBy(desc(hardwareCheckouts.createdAt)),
    db
      .select()
      .from(hardwareItems)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(asc(hardwareItems.name), asc(hardwareItems.binNumber)),
    db
      .select({
        category: hardwareItems.category,
        binNumber: hardwareItems.binNumber,
      })
      .from(hardwareItems),
  ]);

  const categories = [...new Set(allMeta.map((r) => r.category))].sort();
  const bins = [
    ...new Set(
      allMeta
        .map((r) => r.binNumber)
        .filter((b): b is number => typeof b === "number"),
    ),
  ].sort((a, b) => a - b);

  const hasFilters = Boolean(query || category || bin != null);

  return (
    <>
      <PageHeader
        title="Hardware inventory"
        lead="Browse what's available at the hardware desk. Bring your Hive Admit QR code to check items out."
      />

      <Section spacing="md" className="pt-4 sm:pt-8">
        <div className="flex flex-col gap-8">
          {isOrganizer ? (
            <div className="flex justify-end">
              <Button asChild variant="outline" size="sm">
                <Link href="/organizer/hardware">Open organizer checkout desk</Link>
              </Button>
            </div>
          ) : null}

          {myLoans.length > 0 ? (
            <section className="flex flex-col gap-3 rounded-xl border border-border bg-muted/20 p-5">
              <h2 className="text-lg font-semibold text-foreground">
                Your checked-out hardware ({myLoans.length})
              </h2>
              <p className="text-sm text-muted-foreground">
                Remember to return all hardware to the desk before demos wrap up.
              </p>
              <ul className="divide-y divide-border border-t border-border">
                {myLoans.map((loan) => (
                  <li
                    key={loan.checkoutId}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                  >
                    <div>
                      <span className="font-medium text-foreground">{loan.itemName}</span>
                      <span className="ml-2 text-muted-foreground">
                        {loan.itemCategory}
                        {loan.itemBinNumber != null ? ` · Bin ${loan.itemBinNumber}` : ""}
                      </span>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      Checked out {formatApplicationTimestamp(loan.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <form action="/hardware" method="get" className="flex flex-wrap items-end gap-3">
            <div className="flex min-w-48 flex-1 flex-col gap-1.5">
              <Label htmlFor="catalog-search">Search hardware</Label>
              <Input
                id="catalog-search"
                name="q"
                type="search"
                defaultValue={query}
                placeholder="Arduino, sensor, cable..."
                className="h-9"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="catalog-category">Category</Label>
              <select
                id="catalog-category"
                name="category"
                defaultValue={category}
                className="h-9 rounded-lg border border-input bg-background px-2.5 text-sm"
              >
                <option value="">All categories</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="catalog-bin">Bin</Label>
              <select
                id="catalog-bin"
                name="bin"
                defaultValue={bin != null ? String(bin) : ""}
                className="h-9 rounded-lg border border-input bg-background px-2.5 text-sm"
              >
                <option value="">All bins</option>
                {bins.map((b) => (
                  <option key={b} value={String(b)}>
                    Bin {b}
                  </option>
                ))}
              </select>
            </div>
            <Button type="submit" size="lg">
              Filter
            </Button>
            {hasFilters ? (
              <Button asChild variant="outline" size="lg">
                <Link href="/hardware">Clear</Link>
              </Button>
            ) : null}
          </form>

          {items.length === 0 ? (
            <p className="border-y border-border py-8 text-sm text-muted-foreground">
              {hasFilters
                ? "No hardware items match those filters."
                : "Hardware inventory hasn't been posted yet."}
            </p>
          ) : (
            <div className="overflow-x-auto border-y border-border">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="py-2.5 pr-4 font-medium">Name</th>
                    <th className="py-2.5 pr-4 font-medium">Category</th>
                    <th className="py-2.5 pr-4 font-medium">Bin</th>
                    <th className="py-2.5 text-right font-medium">Availability</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td className="py-2.5 pr-4 font-medium text-foreground">
                        {item.link ? (
                          <a
                            href={item.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="underline decoration-border underline-offset-4 hover:decoration-foreground"
                          >
                            {item.name}
                          </a>
                        ) : (
                          item.name
                        )}
                      </td>
                      <td className="py-2.5 pr-4 text-muted-foreground">{item.category}</td>
                      <td className="py-2.5 pr-4 tabular-nums text-muted-foreground">
                        {item.binNumber != null ? `Bin ${item.binNumber}` : "—"}
                      </td>
                      <td
                        className={cn(
                          "py-2.5 text-right font-medium tabular-nums",
                          item.count > 0 ? "text-emerald-800" : "text-muted-foreground",
                        )}
                      >
                        {item.count > 0 ? `Available (${item.count})` : "Out of stock"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Section>
    </>
  );
}
