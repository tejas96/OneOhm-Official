CREATE TABLE "discom_offices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"discom_id" uuid NOT NULL,
	"circle" text NOT NULL,
	"division" text NOT NULL,
	"subdivision" text,
	"circle_incharge_name" text,
	"circle_incharge_phone_e164" text,
	"division_incharge_name" text,
	"division_incharge_phone_e164" text,
	"address" text,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "quotations" ALTER COLUMN "structure_type" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "model_number" text;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "description" text;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "min_wattage_wp" integer;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "max_wattage_wp" integer;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "performance_warranty_years" integer;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "phase" "electric_phase";--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "mppt_count" integer;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "voltage" text;--> statement-breakpoint
ALTER TABLE "properties" ADD COLUMN "discom_office_id" uuid;--> statement-breakpoint
ALTER TABLE "stock_locations" ADD COLUMN "contact_name" text;--> statement-breakpoint
ALTER TABLE "stock_locations" ADD COLUMN "contact_phone_e164" text;--> statement-breakpoint
ALTER TABLE "stock_locations" ADD COLUMN "contact_email" text;--> statement-breakpoint
ALTER TABLE "discom_offices" ADD CONSTRAINT "discom_offices_discom_id_discoms_id_fk" FOREIGN KEY ("discom_id") REFERENCES "public"."discoms"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "discom_offices_name_unique" ON "discom_offices" USING btree ("discom_id",lower("division"),lower(coalesce("subdivision", '')));--> statement-breakpoint
CREATE INDEX "discom_offices_discom_idx" ON "discom_offices" USING btree ("discom_id");--> statement-breakpoint
ALTER TABLE "properties" ADD CONSTRAINT "properties_discom_office_id_discom_offices_id_fk" FOREIGN KEY ("discom_office_id") REFERENCES "public"."discom_offices"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
DROP TYPE "public"."structure_type";