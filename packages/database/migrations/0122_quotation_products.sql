-- A quotation keeps the products it names (names and specifications, never money), so a change
-- in the catalog never alters a paper the customer has. The quotations saved before this get
-- the catalog of today, with the panel at the wattage it was quoted at: size ÷ panels. One moved
-- from the old app (no rates) can hold a guessed number of panels, so there that wattage counts
-- only inside the panel's own range. Same fields as KEPT in the API's quoted-products.ts. The
-- old-app import runs this file again for the quotations it brings.
UPDATE "quotations" SET "snapshot" = "snapshot" || jsonb_build_object('products', "kept"."products")
FROM (
  SELECT q."id", jsonb_agg(jsonb_build_object(
    'id', p."id",
    'name', p."name",
    'brand', p."brand",
    'wattageWp', CASE WHEN w."quoted" THEN q."capacity_wp" / q."module_count" ELSE p."wattage_wp" END,
    'minWattageWp', CASE WHEN w."quoted" AND NOT w."in_range" THEN NULL ELSE p."min_wattage_wp" END,
    'maxWattageWp', CASE WHEN w."quoted" AND NOT w."in_range" THEN NULL ELSE p."max_wattage_wp" END,
    'ratedW', p."rated_w",
    'dcr', p."dcr",
    'efficiencyBp', p."efficiency_bp",
    'technology', p."technology",
    'warrantyYears', p."warranty_years",
    'performanceWarrantyYears', p."performance_warranty_years",
    'modelNumber', p."model_number",
    'mpptCount', p."mppt_count",
    'voltage', p."voltage",
    'capacityWh', p."capacity_wh"
  )) AS "products"
  FROM "quotations" q
  JOIN "products" p
    ON p."id" IN (q."panel_product_id", q."inverter_product_id", q."battery_product_id")
    OR EXISTS (SELECT 1 FROM "quotation_inverters" i WHERE i."quotation_id" = q."id" AND i."product_id" = p."id")
  CROSS JOIN LATERAL (
    SELECT coalesce(q."capacity_wp" / nullif(q."module_count", 0) BETWEEN p."min_wattage_wp" AND p."max_wattage_wp", false) AS "in_range"
  ) r
  CROSS JOIN LATERAL (
    SELECT r."in_range", p."id" = q."panel_product_id" AND q."module_count" > 0
      AND q."capacity_wp" % nullif(q."module_count", 0) = 0
      AND (q."snapshot" ? 'rates' OR r."in_range") AS "quoted"
  ) w
  WHERE jsonb_typeof(q."snapshot") = 'object' AND NOT q."snapshot" ? 'products'
  GROUP BY q."id"
) "kept"
WHERE "kept"."id" = "quotations"."id";
