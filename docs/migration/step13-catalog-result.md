# Step 13 — catalog import: practice result (2026-12-09)

Script: `tooling/legacy-import/src/02-catalog.ts` (+ `catalog-map.ts`, `catalog-others.ts`).
Target: fresh practice DB on branch `feat/catalog-fields` (migration 0114), after `01-staff.ts`.
Run twice: the second run changes nothing and still adds up (safe to repeat).

| Old table | Old | Moved | Skipped | Where it went / why |
|---|---|---|---|---|
| products | 111 | 111 | 0 | 104 panels and inverters → Products; 7 structures → Rate card structure kinds |
| product_prices | 115 | 110 | 5 | current price on each product; 5 older prices archived |
| brands | 23 | 23 | 0 | brand name on each product; manufacturer, website, description archived |
| brand_product_types | 26 | 0 | 26 | archived (owner) |
| product_types / attributes | 3 / 17 | 0 | 20 | covered by the app's fixed categories and spec fields |
| vendors | 4 | 4 | 0 | 3 → Vendors (old code in notes); 1 contractor-type → Contractors |
| discoms (offices) | 10 | 10 | 0 | MSEDCL offices (circle, division, in-charges, 3 mobiles) |
| warehouses | 1 | 1 | 0 | the MAIN store: name, address, contact |

Totals: 104 → 104 products; prices ₹1,29,51,574 → ₹1,29,51,574 (sum of per-unit prices). ✓
The 10 starter products were removed. The archive file sits in `reports/archive/` (git-ignored).

## Rules applied (owner decisions)
- Panel price = old price per Wp × the lowest wattage of the range (e.g. ₹25.50 × 610 = ₹15,555).
- Cost price 0 ("Not set" in the app) until the team fills it.
- 8 inactive products imported as archived (off new quotations).
- Structure price per kW = old base × cost multiplier (₹700 × 10 = ₹7,000); aluminium rail ₹840,
  ground mount ₹7,000 update the built-in kinds; the other 5 are new kinds.

## Owner answers (2026-12-09)
1. The unpriced panel (WAAREE-500Wp-PERC-DCR) is not imported (no old quote used it). Products: 110 moved, 1 skipped.
2. The store keeps the old name "AVI Assocaites".
3. Aluminium rail: priced the new app's way (from its parts); ₹840/kW stays as its benchmark.
4. The contractor is imported with the details the old app has; kinds of work are picked later in the app.
5. Office names keep the old spelling.

## Found while answering 3: old installation pricing is not migrated yet
The old app priced installation from `installation_pricing` (100 rows, one per kW from 1 to 100):
fixed material, MSEDCL charges, electrical work, loading, labour, a floor amount (+25 % per floor),
transport ₹35/km, and a profit % per size (20 % at 2 kW, 18 % at 3 kW, 15 % from 6 kW). GST was
split 5 % on equipment and 18 % on services. The new app prices the same work from the Rate card
(cable metres, earthing, ACDB/DCDB, installation per kW, transport, liaisoning, one margin), which
still holds starter values. Owner (2026-12-09): not migrated as pricing — the new Rate card is the reference; the table is archived.

## Practice run on fresh data (2026-12-14)
The old app has one more product (112). 111 moved (104 panels and inverters, 7 structure kinds), 1 skipped (no price).
Prices: 104 of 104 the same as the old app. The import saves nothing when one check fails, and it runs once.
`--undo` now puts the starter products, the rate card and the store back as they were.
All 15 timed jobs were run on a copy: the catalog causes no alert or message.

### Use test in the new app (2026-12-14)
On a copy, through the API: 26 of 26 active panels and 70 of 70 active inverters price a quote at their own price; all 10
structure kinds price a quote; a site with an imported DISCOM office went from quote to project; 3 of 3 vendors take a
purchase order; every product, vendor, office, store, contractor and the rate card can be saved again. Fixed on the way:
SKUs are imported in capitals as the app saves them, and `WAAREE-Topcon-NONDCR` (575–590 Wp) became
`WAAREE-TOPCON-585-NONDCR`, because its code differed from another panel only by capitals.
The old catalog has no battery product, so after the import the catalog has none.
