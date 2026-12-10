import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({
  protect: vi.fn(),
  currentUser: vi.fn(),
  select: vi.fn(),
  myLoans: [] as Record<string, unknown>[],
  items: [] as Record<string, unknown>[],
  meta: [] as Record<string, unknown>[],
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth: { protect: session.protect },
  currentUser: session.currentUser,
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("404");
  },
}));
vi.mock("@/components/layout", async () => ({
  ...(await import("@/components/layout/container")),
  ...(await import("@/components/layout/section")),
}));
vi.mock("@/components/content", async () => import("@/components/content/page-header"));
vi.mock("@/db", () => ({
  db: { select: session.select },
}));

import HardwareCatalogPage from "@/app/(site)/hardware/page";

beforeEach(() => {
  vi.clearAllMocks();
  session.protect.mockResolvedValue({ userId: "user_attendee" });
  session.currentUser.mockResolvedValue({ publicMetadata: { role: "attendee" } });

  session.myLoans = [
    {
      checkoutId: "chk_1",
      createdAt: new Date("2026-12-10T18:00:00Z"),
      itemName: "Raspberry Pi 5 - 8GB RAM",
      itemCategory: "Microcontrollers & Dev Boards",
      itemBinNumber: 9,
      itemLink: null,
    },
  ];
  session.items = [
    {
      id: "item_1",
      uid: null,
      name: "Arduino Uno",
      category: "Microcontrollers & Dev Boards",
      count: 15,
      binNumber: 26,
      notes: null,
      link: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      id: "item_2",
      uid: null,
      name: "USB 64GB Flash Drive",
      category: "Cables & Connectors",
      count: 0,
      binNumber: 6,
      notes: null,
      link: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ];
  session.meta = [
    { category: "Microcontrollers & Dev Boards", binNumber: 26 },
    { category: "Cables & Connectors", binNumber: 6 },
  ];

  let call = 0;
  session.select.mockImplementation(() => {
    call++;
    if (call === 1) {
      return {
        from: () => ({
          innerJoin: () => ({
            where: () => ({
              orderBy: async () => session.myLoans,
            }),
          }),
        }),
      };
    }
    if (call === 2) {
      return {
        from: () => ({
          where: () => ({
            orderBy: async () => session.items,
          }),
        }),
      };
    }
    return {
      from: async () => session.meta,
    };
  });
});

describe("HardwareCatalogPage (/hardware)", () => {
  it("renders attendee's active loans and catalog availability without organizer link", async () => {
    const html = renderToStaticMarkup(
      await HardwareCatalogPage({ searchParams: Promise.resolve({}) }),
    );

    expect(html).toContain("Your checked-out hardware (1)");
    expect(html).toContain("Raspberry Pi 5 - 8GB RAM");
    expect(html).toContain("Arduino Uno");
    expect(html).toContain("Available (15)");
    expect(html).toContain("Out of stock");
    expect(html).not.toContain("/organizer/hardware");
  });

  it("shows organizer desk link for organizers", async () => {
    session.currentUser.mockResolvedValue({ publicMetadata: { role: "organizer" } });

    const html = renderToStaticMarkup(
      await HardwareCatalogPage({ searchParams: Promise.resolve({}) }),
    );

    expect(html).toContain('href="/organizer/hardware"');
  });
});
