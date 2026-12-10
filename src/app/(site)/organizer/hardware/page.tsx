import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { fetchHardwareInventory } from "@/app/(site)/organizer/hardware/actions";
import { PageHeader } from "@/components/content";
import { Section } from "@/components/layout";
import { HardwareCheckoutDesk } from "@/components/organizer/hardware-checkout-desk";
import { HardwareInventoryManager } from "@/components/organizer/hardware-inventory-manager";
import { requireOrganizer } from "@/lib/auth";
import { hardwareCheckoutEnabled } from "@/lib/features";

export const metadata: Metadata = {
  title: "Hardware inventory",
  description: "Manage hackathon hardware inventory and import spreadsheets.",
  robots: { index: false, follow: false },
};

type PageProps = {
  searchParams: Promise<{
    q?: string | string[];
    category?: string | string[];
    bin?: string | string[];
  }>;
};

export default async function OrganizerHardwarePage({ searchParams }: PageProps) {
  if (!hardwareCheckoutEnabled) {
    notFound();
  }

  const { role } = await requireOrganizer();
  const params = await searchParams;
  const query = (typeof params.q === "string" ? params.q : "").trim();
  const category = (typeof params.category === "string" ? params.category : "").trim();
  const binRaw = typeof params.bin === "string" ? params.bin.trim() : "";
  const bin = binRaw && /^\d+$/.test(binRaw) ? Number(binRaw) : null;

  const { items, categories, bins } = await fetchHardwareInventory({
    query,
    category,
    bin,
  });

  return (
    <>
      <PageHeader
        title="Hardware inventory"
        lead="Manage hardware SKUs by category and bin, or import the inventory spreadsheet."
      />

      <Section spacing="md" className="pt-4 sm:pt-8">
        <div className="flex flex-col gap-10">
          <HardwareCheckoutDesk items={items} />
          <HardwareInventoryManager
            items={items}
            categories={categories}
            bins={bins}
            initialQuery={query}
            initialCategory={category}
            initialBin={bin}
            isAdmin={role === "admin"}
          />
        </div>
      </Section>
    </>
  );
}
