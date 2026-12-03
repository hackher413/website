/**
 * Static site configuration - the single source of truth for routes, external
 * links, and org identity used by the Navbar, Footer, and SEO layer.
 *
 * Yearly/editable content (dates, sponsors, apply URL, etc.) will live in the
 * content layer (Step 8), NOT here. This file holds only the things that are
 * intrinsic to the site's structure.
 */

export const siteConfig = {
  name: "Hack(H)er413",
  shortName: "HH413",
  url: "https://www.hackher413.com",
  tagline: "Open to all. Built so women and gender minorities thrive in tech.",
  description:
    "Hack(H)er413 is a collegiate hackathon at UMass Amherst open to all students - with a mission to create a welcoming space for women and gender minorities to innovate, learn, and feel safe while doing so.",
  social: {
    instagram: "https://www.instagram.com/hackher413/",
    linkedin: "https://www.linkedin.com/company/hackher413/",
    facebook: "https://www.facebook.com/HackHer413/",
    /** Empty until the invite is updated; footer hides blank social hrefs. */
    discord: "",
    email: "mailto:hackher413@gmail.com",
  },
} as const;

export type NavItem = {
  title: string;
  href: string;
};

/** Primary navigation. Order defines display order in the Navbar. */
export const mainNav: NavItem[] = [
  { title: "About", href: "/about" },
  // Schedule: page kept at /schedule but 404s until `schedulePublic` is true.
  { title: "Sponsors", href: "/sponsors" },
  { title: "Winners", href: "/projects" },
  { title: "Team", href: "/team" },
  { title: "FAQ", href: "/faq" },
];

/** The primary conversion action - prefer `primaryCta` from content/apply. */
export const applyNav: NavItem = { title: "Apply", href: "/apply" };

/** Footer link groups. */
export const footerNav: { title: string; items: NavItem[] }[] = [
  {
    title: "Event",
    items: [
      { title: "About", href: "/about" },
      { title: "FAQ", href: "/faq" },
      { title: "Terms", href: "/terms" },
    ],
  },
  {
    title: "Community",
    items: [
      { title: "Team", href: "/team" },
      { title: "Sponsors", href: "/sponsors" },
      { title: "Winners", href: "/projects" },
      { title: "Apply", href: "/apply" },
    ],
  },
];
