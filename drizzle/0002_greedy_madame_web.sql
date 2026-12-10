CREATE TABLE "hardware_checkout_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"hardware_item_id" uuid NOT NULL,
	"application_id" uuid,
	"clerk_user_id" text,
	"actor_user_id" text NOT NULL,
	"action" text NOT NULL,
	"message" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "hardware_checkouts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"hardware_item_id" uuid NOT NULL,
	"application_id" uuid NOT NULL,
	"clerk_user_id" text NOT NULL,
	"email" text NOT NULL,
	"checked_out_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "hardware_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"uid" text,
	"name" text NOT NULL,
	"category" text NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	"bin_number" integer,
	"notes" text,
	"link" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "hardware_items_uid_unique" UNIQUE("uid")
);
--> statement-breakpoint
ALTER TABLE "applications" ADD COLUMN "checked_in_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "applications" ADD COLUMN "checked_in_by" text;--> statement-breakpoint
ALTER TABLE "hardware_checkout_logs" ADD CONSTRAINT "hardware_checkout_logs_hardware_item_id_hardware_items_id_fk" FOREIGN KEY ("hardware_item_id") REFERENCES "public"."hardware_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hardware_checkout_logs" ADD CONSTRAINT "hardware_checkout_logs_application_id_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."applications"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hardware_checkouts" ADD CONSTRAINT "hardware_checkouts_hardware_item_id_hardware_items_id_fk" FOREIGN KEY ("hardware_item_id") REFERENCES "public"."hardware_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hardware_checkouts" ADD CONSTRAINT "hardware_checkouts_application_id_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."applications"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "hardware_checkout_logs_item_idx" ON "hardware_checkout_logs" USING btree ("hardware_item_id");--> statement-breakpoint
CREATE INDEX "hardware_checkout_logs_created_at_idx" ON "hardware_checkout_logs" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "hardware_checkouts_item_idx" ON "hardware_checkouts" USING btree ("hardware_item_id");--> statement-breakpoint
CREATE INDEX "hardware_checkouts_application_idx" ON "hardware_checkouts" USING btree ("application_id");--> statement-breakpoint
CREATE INDEX "hardware_checkouts_clerk_user_idx" ON "hardware_checkouts" USING btree ("clerk_user_id");--> statement-breakpoint
CREATE INDEX "hardware_checkouts_email_idx" ON "hardware_checkouts" USING btree ("email");--> statement-breakpoint
CREATE INDEX "hardware_items_category_idx" ON "hardware_items" USING btree ("category");--> statement-breakpoint
CREATE INDEX "hardware_items_bin_number_idx" ON "hardware_items" USING btree ("bin_number");--> statement-breakpoint
CREATE INDEX "hardware_items_name_idx" ON "hardware_items" USING btree ("name");