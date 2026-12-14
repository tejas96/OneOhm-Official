CREATE TYPE "public"."lead_temperature" AS ENUM('hot', 'warm', 'cold');--> statement-breakpoint
CREATE TABLE "customer_groups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"note" text,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "customers" ADD COLUMN "aadhaar_enc" text;--> statement-breakpoint
ALTER TABLE "customers" ADD COLUMN "aadhaar_last4" text;--> statement-breakpoint
ALTER TABLE "customers" ADD COLUMN "group_id" uuid;--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "temperature" "lead_temperature";--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "wants_loan" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "loan_bank_partner_id" uuid;--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "loan_bank_name" text;--> statement-breakpoint
CREATE UNIQUE INDEX "customer_groups_name_unique" ON "customer_groups" USING btree (lower("name"));--> statement-breakpoint
ALTER TABLE "customers" ADD CONSTRAINT "customers_group_id_customer_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."customer_groups"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leads" ADD CONSTRAINT "leads_loan_bank_partner_id_lending_partners_id_fk" FOREIGN KEY ("loan_bank_partner_id") REFERENCES "public"."lending_partners"("id") ON DELETE no action ON UPDATE no action;