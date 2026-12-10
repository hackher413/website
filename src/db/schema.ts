import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

import type { ApplicationCustomFields } from "@/lib/applications/map-form-to-db";

export type { ApplicationCustomFields };

/**
 * Application lifecycle. `draft` / `submitted` are applicant-facing;
 * decision statuses are set by organizers later.
 */
export const applicationStatusEnum = pgEnum("application_status", [
  "draft",
  "submitted",
  "accepted",
  "denied",
  "waitlisted",
]);

export type ApplicationStatus =
  (typeof applicationStatusEnum.enumValues)[number];

/**
 * One row per Clerk user.
 *
 * Form → DB (see `src/lib/applications/map-form-to-db.ts`):
 * - core form fields: firstName, lastName, resumeUrl
 * - system: clerkUserId, email, status, flagged, timestamps
 * - all other form answers: customFields JSON
 */
export const applications = pgTable(
  "applications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clerkUserId: text("clerk_user_id").notNull().unique(),
    email: text("email").notNull(),
    firstName: text("first_name").notNull(),
    lastName: text("last_name").notNull(),
    status: applicationStatusEnum("status").notNull().default("draft"),
    customFields: jsonb("custom_fields")
      .$type<ApplicationCustomFields>()
      .notNull()
      .default({}),
    /** Resume PDF URL (Vercel Blob upload or external link). */
    resumeUrl: text("resume_url"),
    flagged: boolean("flagged").notNull().default(false),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
    statusUpdatedBy: text("status_updated_by"),
    statusUpdatedAt: timestamp("status_updated_at", { withTimezone: true }),
    flaggedBy: text("flagged_by"),
    flaggedAt: timestamp("flagged_at", { withTimezone: true }),
    checkedInAt: timestamp("checked_in_at", { withTimezone: true }),
    checkedInBy: text("checked_in_by"),
  },
  (table) => [
    index("applications_status_idx").on(table.status),
    index("applications_email_idx").on(table.email),
  ],
);

export type Application = typeof applications.$inferSelect;

/**
 * Hardware inventory SKU (one row per item-at-bin; duplicate names across bins
 * are valid). Aligned with the HUM XIV inventory spreadsheet.
 */
export const hardwareItems = pgTable(
  "hardware_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    /** Optional barcode/label UID; unique when present. */
    uid: text("uid").unique(),
    name: text("name").notNull(),
    category: text("category").notNull(),
    /** Currently available (checkoutable) quantity. */
    count: integer("count").notNull().default(0),
    binNumber: integer("bin_number"),
    /** Freeform notes / Missing/Comments from inventory sheet. */
    notes: text("notes"),
    link: text("link"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("hardware_items_category_idx").on(table.category),
    index("hardware_items_bin_number_idx").on(table.binNumber),
    index("hardware_items_name_idx").on(table.name),
  ],
);

export type HardwareItem = typeof hardwareItems.$inferSelect;

/**
 * Active hardware loans. Returning an item deletes its row and increments
 * `hardware_items.count` in the same transaction.
 */
export const hardwareCheckouts = pgTable(
  "hardware_checkouts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    hardwareItemId: uuid("hardware_item_id")
      .notNull()
      .references(() => hardwareItems.id, { onDelete: "cascade" }),
    applicationId: uuid("application_id")
      .notNull()
      .references(() => applications.id, { onDelete: "cascade" }),
    clerkUserId: text("clerk_user_id").notNull(),
    email: text("email").notNull(),
    /** Clerk user ID of the organizer who checked the item out. */
    checkedOutBy: text("checked_out_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("hardware_checkouts_item_idx").on(table.hardwareItemId),
    index("hardware_checkouts_application_idx").on(table.applicationId),
    index("hardware_checkouts_clerk_user_idx").on(table.clerkUserId),
    index("hardware_checkouts_email_idx").on(table.email),
  ],
);

export type HardwareCheckout = typeof hardwareCheckouts.$inferSelect;

/**
 * Append-only audit log for hardware checkouts, returns, and reminders.
 */
export const hardwareCheckoutLogs = pgTable(
  "hardware_checkout_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    hardwareItemId: uuid("hardware_item_id")
      .notNull()
      .references(() => hardwareItems.id, { onDelete: "cascade" }),
    applicationId: uuid("application_id").references(() => applications.id, {
      onDelete: "set null",
    }),
    clerkUserId: text("clerk_user_id"),
    /** Clerk user ID of the organizer who performed the action. */
    actorUserId: text("actor_user_id").notNull(),
    action: text("action").notNull(),
    message: text("message"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("hardware_checkout_logs_item_idx").on(table.hardwareItemId),
    index("hardware_checkout_logs_created_at_idx").on(table.createdAt),
  ],
);

export type HardwareCheckoutLog = typeof hardwareCheckoutLogs.$inferSelect;
