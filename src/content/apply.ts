/**
 * Apply-page content + open/closed toggle shared by marketing CTAs and the form.
 *
 * Launch flip: set `APPLICATIONS_OPEN` to `true` (and enable production auth in
 * `src/lib/features.ts`). Optionally set `event.isConcluded` to `false` in
 * `src/content/event.ts` so the hero uses the live dates line.
 *
 * Team dry-run (no public launch): see `applicationsDryRunEnabled` in
 * `src/lib/features.ts` and share `/apply/organizer-test` privately.
 */

/** Single switch for CTAs, form, and server submit. Keep false until launch day. */
const APPLICATIONS_OPEN = false;

const closedDeadline =
  "Applications for Hack(H)er413 2027 open soon. Join the list and we'll email you when they do.";

const openDeadline =
  "Applications are open. We review on a rolling basis and email decisions as we go.";

export const applyIntro = APPLICATIONS_OPEN
  ? {
      title: "Apply to Hack(H)er413 2027.",
      lead: "About ten minutes. No experience required - just curiosity.",
    }
  : {
      title: "Applications open soon.",
      lead: "Join the mailing list for Hack(H)er413 2027 - no experience required, just curiosity.",
    };

/**
 * Marketing CTAs + apply form + server submit.
 * Flip `APPLICATIONS_OPEN` above; `deadline` / `applyIntro` stay in sync.
 */
export const applyStatus = {
  isOpen: APPLICATIONS_OPEN,
  /** Shown near CTAs and on the form when closed. */
  deadline: APPLICATIONS_OPEN ? openDeadline : closedDeadline,
};

/** Short privacy note under the apply form submit row. */
export const applyPrivacyNote =
  "We use your information only for Hack(H)er413 admissions and event logistics. We never sell it.";

/** Mailing-list signup, surfaced while applications are closed. */
export const mailingListUrl = "https://forms.gle/tGWo3TyTp1F9HRjw9";

/**
 * Sitewide primary conversion action. Navbar, hero, and page CTAs should use
 * this so open/closed state stays consistent.
 */
export const primaryCta = applyStatus.isOpen
  ? {
      label: "Apply now",
      href: "/apply",
      external: false as const,
    }
  : {
      label: "Join the 2027 list",
      href: mailingListUrl,
      external: true as const,
    };

export type ApplyStep = {
  title: string;
  description: string;
};

export const applySteps: ApplyStep[] = [
  {
    title: "Fill out the form",
    description:
      "Tell us a bit about you and why you want to hack with us. It's short, we promise.",
  },
  {
    title: "Get your decision",
    description:
      "We review on a rolling basis and email you with next steps and event details.",
  },
  {
    title: "Show up and build",
    description:
      "Arrive at check-in, meet your people, and make something you're proud of.",
  },
];

export const applyEligibility = [
  "Open to college and university students of every gender, major, and experience level.",
  "Currently enrolled, or graduated within the last 12 months.",
  "Our mission centers women and non-binary students; allies are warmly welcome.",
  "Beginners and first-time hackers are especially encouraged.",
];

export type StatusNextStep = {
  label: string;
  href: string;
  external?: boolean;
  /** Honey = primary action; outline = secondary. */
  variant?: "honey" | "outline";
};

/** Extra actions on /apply/status when someone is not accepted. */
export const statusNextSteps: Partial<
  Record<"denied", { note: string; actions: StatusNextStep[] }>
> = {
  denied: {
    note: "You can still be part of the weekend - mentor, volunteer, or stay close for next year.",
    actions: [
      {
        label: "Email about volunteering",
        href: "mailto:hackher413@gmail.com?subject=Volunteer%20at%20Hack(H)er413",
        external: true,
        variant: "honey",
      },
      {
        label: "Ask about mentoring",
        href: "mailto:hackher413@gmail.com?subject=Mentor%20at%20Hack(H)er413",
        external: true,
        variant: "outline",
      },
      {
        label: "Join the 2027 list",
        href: mailingListUrl,
        external: true,
        variant: "outline",
      },
      {
        label: "Read the FAQ",
        href: "/faq",
        variant: "outline",
      },
    ],
  },
};
