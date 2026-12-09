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

## Open points for the owner
1. One panel has no price in the old app ("Waaree … 49-510Wp", code WAAREE-500Wp-PERC-DCR): imported
   off new quotations. Price it in the app, or leave it archived.
2. The old store's name and code look swapped (name "AVI Assocaites", code "Oneohm Hub Store").
   Imported name: "AVI Assocaites". Which name should the store have?
3. Aluminium rail is priced from its 6 parts in the new app; the ₹840 per kW is used only if
   the parts are removed.
4. The contractor from the old vendors has no kinds of work yet; pick them in Contractors.
5. Office names keep the old spelling (e.g. "Kolhapur O& M Urabn Dn"); rename in the app if wanted.
