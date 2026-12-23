ALTER TYPE "public"."journal_source" ADD VALUE 'vendor_advance_refunded';--> statement-breakpoint
ALTER TYPE "public"."journal_source" ADD VALUE 'cash_top_up';--> statement-breakpoint
CREATE TABLE "vendor_advance_refunds" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"advance_id" uuid NOT NULL,
	"amount_paise" bigint NOT NULL,
	"method" "payment_method" NOT NULL,
	"received_on" date NOT NULL,
	"reference" text,
	"recorded_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "payables" ADD COLUMN "cost_kind" text DEFAULT 'work' NOT NULL;--> statement-breakpoint
ALTER TABLE "payables" ADD COLUMN "cancelled_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "payables" ADD COLUMN "cancelled_by_user_id" uuid;--> statement-breakpoint
ALTER TABLE "payables" ADD COLUMN "cancel_reason" text;--> statement-breakpoint
ALTER TABLE "vendor_advances" ADD COLUMN "refunded_paise" bigint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "vendor_advance_refunds" ADD CONSTRAINT "vendor_advance_refunds_advance_id_vendor_advances_id_fk" FOREIGN KEY ("advance_id") REFERENCES "public"."vendor_advances"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendor_advance_refunds" ADD CONSTRAINT "vendor_advance_refunds_recorded_by_user_id_users_id_fk" FOREIGN KEY ("recorded_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "vendor_advance_refunds_advance_idx" ON "vendor_advance_refunds" USING btree ("advance_id");--> statement-breakpoint
ALTER TABLE "payables" ADD CONSTRAINT "payables_cancelled_by_user_id_users_id_fk" FOREIGN KEY ("cancelled_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;