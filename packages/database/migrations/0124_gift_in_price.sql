ALTER TABLE "quotation_lines" ADD COLUMN "add_to_price" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "quotation_lines" ADD COLUMN "gift_unit_paise" bigint DEFAULT 0 NOT NULL;