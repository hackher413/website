/**
 * Core event facts - the yearly-changing details referenced across pages.
 * Kept in one place so a new cycle is a single edit.
 */

export const event = {
  /** Display date range for the current cycle. */
  dates: "February 27-28, 2027",
  year: 2027,
  duration: "24 hours",
  venue: {
    name: "Computer Science Building",
    org: "University of Massachusetts Amherst",
    location: "Amherst, Massachusetts",
  },
  cost: "Free to attend",
  /**
   * Live cycle vs. between-cycle hero copy. `false` while the current cycle is
   * active (hero shows the live dates line); set `true` after the event ends
   * until the next cycle opens.
   */
  isConcluded: false,
  concludedMessage:
    "February 27-28, 2027 at UMass Amherst - open to all. Applications open soon.",
} as const;

export type EventStat = { value: string; label: string };

/**
 * Canonical stats for the current cycle. About picks a subset plus extras;
 * nowhere else should invent its own numbers.
 */
export const eventStats: EventStat[] = [
  { value: "400+", label: "Attendees" },
  { value: "80+", label: "Universities" },
  { value: "19", label: "Countries" },
  { value: "24", label: "Hours" },
  { value: "45", label: "Majors" },
  { value: "88", label: "First-timers" },
];

/** Stats shown on the About page. */
export const aboutStats: EventStat[] = [
  eventStats[0],
  eventStats[1],
  eventStats[4],
  eventStats[5],
];
