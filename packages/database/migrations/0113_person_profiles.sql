CREATE TYPE "public"."person_gender" AS ENUM('female', 'male', 'other', 'prefer_not_to_say');--> statement-breakpoint
CREATE TABLE "person_identity" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"aadhaar_enc" text,
	"aadhaar_last4" text,
	"pan_enc" text,
	"pan_last4" text,
	"bank_account_enc" text,
	"bank_account_last4" text,
	"bank_ifsc" text,
	"bank_name" text,
	"bank_holder_name" text,
	"gstin" text,
	"updated_by_user_id" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "person_profiles" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"date_of_birth" date,
	"gender" "person_gender",
	"address_line" text,
	"city" text,
	"state" text DEFAULT 'Maharashtra',
	"pincode" text,
	"alternate_phone_e164" text,
	"joined_on" date,
	"experience_years" integer,
	"profession" text,
	"firm_name" text,
	"firm_code" text,
	"firm_contact_person" text,
	"firm_gstin" text,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "avatar_document_id" uuid;--> statement-breakpoint
ALTER TABLE "person_identity" ADD CONSTRAINT "person_identity_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "person_identity" ADD CONSTRAINT "person_identity_updated_by_user_id_users_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "person_profiles" ADD CONSTRAINT "person_profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "person_profiles_firm_code_unique" ON "person_profiles" USING btree ("firm_code") WHERE "person_profiles"."firm_code" is not null;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_avatar_document_id_documents_id_fk" FOREIGN KEY ("avatar_document_id") REFERENCES "public"."documents"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
-- Aadhaar, PAN and staff bank: HR, Accounts, Admin and Super Admin only (owner, 2026-12-07).
INSERT INTO "role_capabilities" ("role_id", "capability")
SELECT r."id", 'people.identity'
FROM "roles" r
WHERE r."key" IN ('hr', 'accounts', 'admin', 'super_admin')
ON CONFLICT DO NOTHING;
