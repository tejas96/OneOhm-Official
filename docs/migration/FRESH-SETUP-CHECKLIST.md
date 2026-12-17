# Fresh setup checklist — money and rates the team enters themselves

The data migration moves records (products, customers, projects…). It does **not** move money
settings and rates: the team enters them in the new app, so they know every number they set.
Everything below is in the web app under **Settings** unless said otherwise. Today these screens
hold **starter values** (marked "Starter values: review and replace") — not OneOhm's numbers.

## 1. Products (Settings → Products) — after the catalog import
| What | State after migration | Who / what to do |
|---|---|---|
| Cost price (103 panels and inverters) | Empty — shows "Not set" | Accounts/Purchase: enter the buying cost of each product |
| Selling price | Old price brought over (owner, 2026-12-09) | Sales head: review each price |
| GST % | From the old app (5 % or 18 %) | Accounts: confirm |
| HSN/SAC code | Empty | Accounts: enter (printed on tax invoices) |

## 2. Rate card (Settings → Rate card) — prices every quotation
| Tab | What to enter |
|---|---|
| Rate lines | Price **and cost** of each line: DC/AC cables per metre, earthing kit, ACDB/DCDB, installation per kW, extra floor, DISCOM liaisoning, conduit, cable tray, clamps and rails, installer/helper day, scaffolding, lifting |
| Site types | For each structure kind (RCC elevated, tin shed, aluminium rail, ground mount, custom and the 5 imported old kinds): price **and cost** per kW, or its parts; crew; cable runs |
| Labour and travel | Base location, transport flat charge, per-km charge, free km |
| Pricing rules | Pricing mode (line rates or cost + margin), margin %, contingency %, tolerance %, GST for goods and services |

Imported structure kinds carry the old price per kW (e.g. ₹7,000) and **cost 0** — enter the cost.

## 3. Other money settings
| Screen | What to check or enter |
|---|---|
| DISCOMs and subsidy | Central subsidy (PM Surya Ghar) slabs and cap; state top-up rules if any |
| Payment terms | Payment plans and milestones (advance, installation, commissioning…) |
| Approvals | Discount limits and who approves |
| Contractors | Each contractor's rates, kinds of work, TDS %, retention; bank details |
| Inventory → Vendors | Bank details (none in the old app) |
| Inventory → Stock | Opening stock count (the old app had no stock records) |
| Warranty (After-sales) | Company warranty years per part (used when a product has none) |
| AMC plans | Plans and prices |
| Points and rewards / Bonuses | Point values and bonus rules |
| Company | Bank, signatory, GSTIN shown on documents |

## 4. Not migrated on purpose (kept only in the archive file)
Old installation pricing table (100 sizes), profit % by size, old GST split, old cost multipliers,
older product prices. The new Rate card replaces them.
