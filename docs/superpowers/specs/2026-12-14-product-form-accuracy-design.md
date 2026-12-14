# Correct product and rate card values: findings and decisions

**Date:** 2026-12-14. **Branch:** `fix/product-form`, from `origin/main` (`f58953b0`).
**Goal:** an admin can enter about 100 cost prices and new products, and a wrong value is refused or
shown before it is saved.

Every finding below was seen on a local copy of the real catalog, in the form or through the API.
Live was only read. Live today: 27 panels, 77 inverters, no other products, 0 costs, 0 quotations,
0 rate lines linked to a product.

## 1. Findings

| # | Finding (seen) | Task |
|---|---|---|
| F1 | A whole-number box turns `3.3` into `33` and `547.5` into `5475` (about 50 boxes use it) | 1 |
| F2 | A box that holds 0 turns typed `24` into `240`; an emptied box jumps back to 0 | 1 |
| F3 | Pasted "1.2 lakh" becomes ₹1.20 | 1 |
| F4 | Inverter and battery size is asked in watts; `5` is saved as 5 W | 2, 6, 7 |
| F5 | The price label does not say "per piece". A per-watt price (₹24) is accepted for a panel | 5, 7 |
| F6 | An emptied GST box saves 0% | 6, 7 |
| F7 | A new panel is DCR by default; a "Non-DCR" panel was saved as DCR | 5, 6, 7 |
| F8 | A missing cost is stored as 0 and is easy to miss | 6, 7, 8 |
| F9 | Efficiency, Technology and Warranty show for every category, also Transport | 2, 7 |
| F10 | Values of the old category stay and are saved after a category change | 2, 4, 6 |
| F11 | After panel → inverter the type box looks empty, but `TOPCon` is saved | 2, 4, 6 |
| F12 | Unit and GST do not follow the category (Transport keeps "nos" and 5%) | 2, 6 |
| F13 | A battery has no storage (kWh) field | 2, 3, 7 |
| F14 | The category of a used product can change; its quotation then cannot be priced | 4 |
| F15 | Installation, Transport and Liaisoning can be added as products, but quotations price them from the rate card | 6, 7 |
| F16 | Such service products show in store stock and purchase requests | 6 (none can be added) |
| F17 | An inverter saves without phase or type; all 77 inverters have no type | 2, 3, 4 |
| F18 | Silly inverter sizes are accepted: 5 W, 33 W, 100 kW single phase | 2, 5 |
| F19 | Efficiency 2.15% and 90% are accepted for a panel | 5 |
| F20 | Cost above selling price gives no warning | 5 |
| F21 | The name disagrees with size, DCR, phase, type or technology, with no warning | 5 |
| F22 | The same product can be added again with a new SKU | 5 |
| F23 | Only the lowest wattage of a range can be saved | 2 |
| F24 | Warranty 0 years is accepted | 4 |
| F25 | GST 0% gives no warning | 5 |
| F26 | A panel can have the unit kW | 2 |
| F27 | Two people save the same product: the first change is lost, with no message | 4, 7 |
| F28 | The same happens on the rate card, for the whole card | 4, 10 |
| F29 | Installation or structure at ₹0 is accepted | 10 |
| F30 | A rate with cost above price is accepted | 10 |
| F31 | A crew on a site type plus installation per kW counts labour twice | 10 |
| F32 | "Cost plus target margin" with empty costs is accepted; quotations are then refused | 10 |
| F33 | Two rates can have the same name | 10 |
| F34 | Discount limit 100% and GST 0% on the card are accepted | 10 |
| F35 | A cable rate can link to a Transport product; cable went from ₹1,560 to ₹52,000 | 9 |
| F36 | Escape closes a form and loses the typing, with no question | 7, 10 |
| F37 | 104 products, no search and no "cost not set" filter | 8 |
| F38 | Each deploy runs the seed on live. The import removed the 10 starter products, so the next deploy of any PR adds them again, active, with made-up prices (found in review; live has 0 today) | 0B |

## 2. Decisions

- **D1 Refuse or warn.** Refuse what can never be right. Warn, and let the person save with
  **Save anyway**, for what is unusual. Warnings live in the web app; rules live in `@oneohm/domain`
  and the API enforces the refusals.
- **D2 Goods only.** The product form sells goods: panel, inverter, battery, structure, cable,
  electrical, other. Installation, transport and liaisoning are priced in Rate card only. A service
  product that already exists (none on live) can still be edited or archived.
- **D3 Boxes per category.** The table in section 3 is the only source: form, API and clearing use it.
- **D4 Versions.** `products.version` and `rate_cards.version` follow the project pattern
  (`version()` in `columns.ts`, conflict code `stale`). The version is optional in the API, so a tab
  opened before the deploy still works. A datasheet upload does not raise the version.
- **D5 Category lock.** The category cannot change after a quotation, order, request, stock movement,
  site slip, installed asset or rate line uses the product.
- **D6 Inverter type.** One migration fills the type from the name, with the same rule the quotation
  builder uses today (`hyb` → Hybrid, `off.?grid` → Off-grid, else On-grid). Expected on live: 64
  On-grid, 13 Hybrid. Quotation PDFs then also print the type.
- **D7 Cost.** An empty cost is stored as 0, which the app already shows as "Not set". It never blocks.
- **D8 Inactive products** need no price and may stay incomplete, so an old product can always be
  archived. They cannot lose a box they had. Switching one on runs every check.
- **D9 Seed.** Starter products are added only to an empty catalog.

## 3. Boxes per category

| Category | Own boxes (required in bold) | Unit | New-product GST |
|---|---|---|---|
| panel | **wattage**, range (both or none), **DCR or Non-DCR**, technology, efficiency, warranty, performance warranty | nos, fixed | 5% |
| inverter | **size in kW**, **type**, **phase**, MPPT, voltage, efficiency, warranty | nos, fixed | 5% |
| battery | **power in kW**, **storage in kWh**, battery type (`technology`), warranty | nos, fixed | choose |
| structure | none | nos (default), set, kg, m, kW | choose |
| cable | none | m (default), lot | choose |
| electrical | none | nos (default), set, lot | choose |
| other | none | nos (default), pair, set, m, kg, lot | choose |

All categories keep: name, model number, description, brand, SKU, price, cost, GST, HSN/SAC,
datasheet, available. `5%` is what all 104 live panels and inverters carry today.

## 4. Limits

Measured on the 104 live products, so that real products do not warn.

| Check | Normal range | Live today |
|---|---|---|
| Panel price | ₹10 – ₹45 per Wp | ₹14.00 – ₹33.00 |
| On-grid inverter price | ₹1.50 – ₹20 per W | ₹2.60 – ₹13.50 |
| Hybrid or off-grid inverter price | ₹8 – ₹120 per W | ₹14.55 – ₹76.93 |
| Inverter size | refuse under 300 W; warn under 1 kW or above 350 kW | 1 – 100 kW |
| Single-phase inverter | warn above 10 kW | up to 6 kW |
| Battery storage | refuse under 100 Wh; warn under 1 kWh or above 500 kWh | none |
| Battery power | refuse under 300 W; warn under 1 kW or above 350 kW | none |
| Panel efficiency | 15% – 26% | 21% – 25% |
| Inverter efficiency | 90% – 99.9% | 97% – 99% |
| Discount limit on the card | warn above 20% | 3% |

With these limits exactly 2 live products warn, and both are real: "Tata PERC 610Wp" and "Waaree Solar
Panel PERC Non-DCR -585Wp" say PERC but carry the technology TOPCon. The admin must say which is right.

## 5. Not in this work

- A quotation keeps using the prices it was made with. No old quotation is repriced.
- Wattage, DCR and price of a used product can still change, as today.
- Vendor lists and stock minimums do not lock the category: they hold no price or size.
- No change in the field app or customer app. The API only adds optional fields.
- Battery price limits: there is no battery in the catalog to measure.
