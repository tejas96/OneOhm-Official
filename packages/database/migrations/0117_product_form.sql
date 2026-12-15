ALTER TABLE "products" ADD COLUMN "capacity_wh" integer;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "rate_cards" ADD COLUMN "version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
-- The type the quotation builder read from the name until now, written down for every inverter.
UPDATE "products" SET "technology" = CASE
  WHEN lower(btrim(coalesce("technology", ''))) = 'on-grid' THEN 'On-grid'
  WHEN lower(btrim(coalesce("technology", ''))) = 'hybrid' THEN 'Hybrid'
  WHEN lower(btrim(coalesce("technology", ''))) = 'off-grid' THEN 'Off-grid'
  WHEN "sku" || ' ' || "name" ~* 'hyb' THEN 'Hybrid'
  WHEN "sku" || ' ' || "name" ~* 'off.?grid' THEN 'Off-grid'
  ELSE 'On-grid' END
WHERE "category" = 'inverter';
