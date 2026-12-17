# Step 13 — Catalog gap register (old Fly app → new OneOhm)

Counts are from the old database copy (2026-12-07). "New app has it?" says where the value
lands today. Rows marked ✗ need the owner's choice (Add / Archive / Skip). Screens:
`migration-screens/step13-catalog/` (outside the repo).

## Products (111: 76 inverters, 28 panels, 7 structures; 8 inactive; 97 used in old quotes)

| Old field | Filled | New app has it? | Note |
|---|---|---|---|
| name | 111 | ✓ Name | |
| code | 111 | ✓ SKU | |
| brand | 111 | ✓ Brand (text) | |
| product type | 111 | ✓ Category (panel / inverter / structure) | |
| unit (pcs 106, set 5) | 111 | ✓ Unit | pcs → nos |
| status (8 inactive) | 111 | ✓ "Available for new quotations" / archived | |
| product warranty years | 80 | ✓ Warranty (years) | |
| efficiency | 34 | ✓ Efficiency (%) | |
| wattage (panels) | 28 | ✓ Panel wattage (Wp) | |
| DCR (panels) | 28 | ✓ DCR switch | |
| technology (panels) | 28 | ✓ Technology | |
| capacity kW (inverters) | 76 | ✓ Rated output (W) | |
| description | 57 | ✗ | |
| model number | 60 | ✗ | |
| performance warranty years | 24 | ✗ only one warranty field | panels only |
| phase type (inverters) | 76 | ✗ | inverters only |
| min / max system size kW (inverters) | 76 | ✗ | inverters only |
| voltage | 34 | ✗ | |
| MPPT channels | 10 | ✗ | inverters only |
| min / max wattage in batch (panels) | 28 | ✗ new app has one wattage | panels only |
| structure type, material, weight, wind speed | 7 / 7 / 6 / 1 | ✗ | structures only |

## Prices (115 rows; 4 products have 9 rows of history)

| Old field | Filled | New app has it? | Note |
|---|---|---|---|
| unit price | 115 | ✓ Selling price | Panels were per watt (₹/Wp); new app is per panel |
| GST rate (5 % ×108, 18 % ×7) | 115 | ✓ GST % | |
| cost price | — (none in old app) | new app needs Cost price | |
| cost multiplier (≠1 only on 7 structures) | 115 | ✗ | |
| effective from / to (price history) | 115 / 11 | ✗ new app keeps the current price only | |

Structures: the new app prices structure per kW in Settings → Rate card by structure type
(RCC elevated, tin shed, aluminium rail, ground mount, custom), not as products.

## Brands (23), product types (3), attributes (17)

| Old field | Filled | New app has it? |
|---|---|---|
| brand name | 23 | ✓ Brand text on each product |
| manufacturer name | 22 | ✗ |
| description | 4 | ✗ |
| website | 1 | ✗ |
| brand ↔ product-type links | 26 | ✗ |
| product types and their 17 attribute definitions | 3 / 17 | ✓ covered by fixed categories and fixed spec fields |

## Vendors (4: 3 suppliers, 1 contractor)

| Old field | Filled | New app has it? |
|---|---|---|
| name | 4 | ✓ |
| contact person, phone | 3 / 3 | ✓ |
| address, city, state, pincode | 3 | ✓ Address (one text box) |
| GSTIN, PAN, email | 2 / 1 / 1 | ✓ |
| credit days / payment terms | 2 | ✓ Payment terms (days) |
| bank details | 0 | ✓ |
| vendor code | 4 | ✗ |
| vendor type (supplier / contractor) | 4 | ✗ vendors are suppliers; the new app has a separate Contractors page |

## DISCOM offices (10 MSEDCL division offices; 579 customer sites point to one)

| Old field | Filled | New app has it? |
|---|---|---|
| circle (Sangli, Kolhapur, Satara) | 10 | ✗ new app has the DISCOM company only (MSEDCL) |
| division | 10 | ✗ |
| circle in-charge, division in-charge names | 10 / 10 | ✗ |
| mobile | 3 | ✗ |
| testing unit, sub-division, section, engineer names, address, email, location | 0 | ✗ |

## Warehouse (1)

| Old field | Filled | New app has it? |
|---|---|---|
| name, code, address, city | 1 | ✓ Stock location |
| contact person, phone, email | 1 | ✗ |
| type (own), manager | 1 / 0 | ✗ |

## Not used in the old app (0 rows)
purchase orders, stock, stock movements, dispatches, allocations, project vendors.

## New app starter data
10 "Starter catalog" placeholder products and 4 DISCOMs (MSEDCL, TATA, ADANI, BEST).
