# Step 15 — Quotations: gap register (old → new)

Counts from the old database copy (2026-12-09). ✓ = the new app has a place. ✗ = owner decides.
Rules already set: the new app is the reference; old quotes keep their **own** stored totals and
lines and are **not** re-priced with today's rate card; old settings tables are archived.

## What the old app has
| Old table | Rows | New |
|---|---|---|
| quotes | 2,576 | Quotations (one per offer on a site) |
| quote_versions | 2,847 | One quotation **revision** each (`previous_quotation_id` links them) |
| quote_configurations | 1 | Archived — old settings (validity days, margin tiers, GST split, milestones) |

## Quotes by status
| Old status | All | Deleted | Voided | Live |
|---|---|---|---|---|
| draft | 1,395 | 9 | 2 | 1,384 |
| sent | 790 | 20 | 2 | 768 |
| accepted | 390 | 0 | 8 | 382 |
| rejected | 1 | 0 | 0 | 1 |
| **total** | **2,576** | **29** | **12** | **2,535** |

- The 8 voided accepted quotes belong to 8 **cancelled** projects.
- 383 projects point to an accepted quote; each project's contract version is that quote's latest.
- 7 accepted quotes have no project.
- Live versions: 2,756. 221 of them are older revisions (draft 65, sent 122, accepted 34).
- 394 sites have a live sent quote and no accepted one. 518 sites have only drafts.
- 303 drafts are from the last 60 days.

## Quote fields
| Old field | Filled | New app has it? |
|---|---|---|
| customer, site | 2,576 | ✓ Customer and site (Step 14 id map); the site's lead is linked |
| quote number (`QT-ONEOHM_EPC-2026-0001` … `-2577`) | 2,576 | ✓ Number — **Q4**: keep the old number or give a new `OH-Q-…` |
| quote date | 2,576 | ✓ Created date |
| valid until | 2,576 | ✓ Valid until — **Q7**: 636 sent quotes are past it |
| status | 2,576 | ✓ Draft / Sent / Accepted / Rejected; older revisions → Superseded |
| accepted at | 390 | ✓ Accepted at |
| customer signature (a typed name, e.g. "sachin patil") | 390 | ✗ **Q5** |
| rejection reason | 1 | ✓ Rejection reason |
| internal notes (e.g. "Fabricated structure considered") | 26 | ✗ **Q5** |
| customer notes (e.g. "Required walkway and Ladder") | 55 | ✗ **Q5** |
| sales person | 232 | ✗ (new app has "created by" only; all 232 are the same as the creator) |
| created by | 2,576 | ✓ Created by (Step 12 staff) |
| deleted at | 29 | ✗ **Q3** |
| voided at + void reason | 12 | ✗ **Q3** |
| reseller | 0 | — empty, nothing to move |

## Version fields
| Old field | Filled | New app has it? |
|---|---|---|
| version number | 2,847 | ✓ Revision |
| system type (all on-grid) | 2,847 | ✓ System type |
| project type (residential 2,454 · commercial 305 · apartment 56 · industrial 28 · institutional 4) | 2,847 | ✓ Subsidy category (individual / society / commercial) |
| total watts, kW | 2,847 | ✓ Capacity Wp, target Wp |
| final price (with GST) | 2,847 | ✓ Total — set to the old value |
| effective price (after subsidy) | 2,847 | ✓ Effective — set to the old value |
| subsidy amount + scheme name | 2,468 applicable | ✓ Subsidy — set to the old value |
| discount | 644 above ₹0 | ✓ Discount — set to the old value |
| GST (5 % equipment + 18 % services: 2,720 · 12 % on 70 % + 18 % on 30 %: 127) | 2,847 | ✓ Tax on each line, total set to the old value |
| panels (brand, watts, qty, ₹/Wp, DCR) | 2,058 | ✓ Panel lines (all 90 quoted products exist from Step 13) |
| inverters (1 or 2 models) | 2,058 | ✓ Inverter rows |
| structure (9 old kinds) | 2,058 (110 blank) | ✓ Structure kind from Step 13 |
| installation breakdown (labour, electrical, transport, MSEDCL, floor, loading, fixed material) | 2,058 | ✓ One line each |
| floors, distance km | 2,847 | ✓ Floors, distance |
| **no lines — totals and brand only** (accepted 104, sent 435, draft 250) | 789 | ✗ **Q2** — the new app needs a panel and an inverter |
| profit amount / % | 2,058 | ✗ **Q6** — cost and margin |
| payment milestones (e.g. 90 / 5 / 5) | 2,847 | → Step 16: the project's payment plan |
| completion weeks (1–5) | 2,847 | → Step 16 (project) |
| change summary (e.g. "Revised via calculator") | 271 | ✗ **Q5** |
| calculator warnings (e.g. "panel capacity under 5 kW") | 188 | ✗ (old calculator message; propose Archive) |
| full old snapshot | 2,847 | ✓ Kept inside the quotation's snapshot, for proof |

## Seen in the app (one sample old quote, practice DB)
One accepted old quote (`QT-ONEOHM_EPC-2026-0820`, 2 kW) was put in the practice DB by hand to see
the new screens. Screenshots are kept outside the repo (`qa-backups/step15-screens/`, they show a
customer name). What we saw:
- Total ₹1,05,557.64, subsidy ₹60,000 and effective ₹45,558 show exactly as the old app.
- The old number shows in the header. Lines, subtotal, discount, GST, cost and margin all add up.
- The old app's line prices are **costs**; its profit (e.g. 10 %) is added on top. So each line is
  moved as old cost × (1 + profit %): the lines add up to the old subtotal, "Our cost" = old cost,
  "Margin" = old profit.
- **Found:** the inverter shows "No longer in the catalog". The product is archived (inactive).
  305 old versions use one of 8 archived products. Fix: show the archived product's own name.
- 30 versions: the stored final price = snapshot total minus a discount given later. The stored
  final price wins.

## Not in this step
- Quote PDFs (286) and other files saved on quotes → Files step.
- Projects, payment plans, completion weeks → Step 16.

## Owner answers (2026-12-09)
1. **Accepted + latest sent** move: 382 accepted (latest version each) + 394 latest sent (one per
   site with no accepted quote) = 776 quotations. Drafts and older versions → archive file.
2. **Summary lines** for versions with totals only: one line per part from the totals; panel and
   inverter picked by the old brand + watts. Totals stay exact.
3. Deleted (29) and voided (12) → **archive file**, with their reason. Note for Step 16: the 8
   cancelled projects then have no quotation in the app.
4. **Keep the old number** (`QT-ONEOHM_EPC-…`). New quotes keep the `OH-Q-…` series.
5. **Add a notes field** on the quotation: internal notes, customer notes, change summary and the
   accepted-by name go there.
6. **Old cost + profit**: "Our cost" = old cost, "Margin" = old profit.
7. 312 expired sent quotes **stay Sent** with their old valid-until date.

## Dev plan (needs owner OK before build)
- Add: quotation `notes` (text, optional). Shown on the quotation page, editable while the quote
  is open, read-only once accepted. Migration + API + web + field app if it shows quotes.
- Fix: an archived product shows its own name on a quotation, not "No longer in the catalog".

## Questions for the owner (asked 2026-12-09)
1. Which quotes move: all 2,535 live quotes with every version, or only accepted + the latest sent per open site?
2. The 789 versions with totals only: build one line per category from the totals and pick the product by brand + watts, or archive them?
3. Deleted (29) and voided (12): archive them, or move them as rejected?
4. Number: keep the old `QT-…` number, or give a new `OH-Q-…` number (old number kept for search)?
5. Notes, change summary, signature name: add a notes field on the quotation, or write them into the lead history?
6. Cost and margin: from the old profit amount, or "Not set" until the team fills costs?
7. 636 sent quotes past their valid-until date: keep them "sent" with the old date, or mark them rejected/expired?
