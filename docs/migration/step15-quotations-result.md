# Step 15 — quotations: practice result (2026-12-09)

Script: `tooling/legacy-import/src/04-quotations.ts` (+ `quote-write.ts`, `quote-lines.ts`,
`quote-map.ts`). Target: fresh practice DB copy on branch `feat/quotation-notes` (migration 0117)
after Steps 12–14. Run three times: each run changes nothing new and still adds up.
Owner answers: `step15-quotations-gap-register.md`.

| Old table | Old | Moved | Skipped (archived) | Failed |
|---|---|---|---|---|
| quotes | 2,576 | 776 | 1,800 | 0 |
| quote_versions | 2,847 | 776 | 2,071 | 0 |

Moved: 382 accepted + 394 sent (the latest sent quote of each site with no accepted one), each
with its latest version. Totals old → new, to the paisa:
- Total price ₹17,87,10,868.61 → ₹17,87,10,868.61 ✓
- Effective price ₹12,59,17,948.61 → ₹12,59,17,948.61 ✓
- Every quotation's lines add up to its subtotal, discount, GST, total and cost ✓

Skipped, all kept in the archive file (`reports/archive/quotations-*.json`, git-ignored):
drafts 1,384 · older sent quote on the same site 202 · sent quote on a site that has an accepted
one 172 · deleted 29 · voided 12 (with the old reason) · rejected 1 · older versions 92 + versions
of quotes not moved 1,979.

## How old quotes look in the new app
- Same number as the old app (`QT-ONEOHM_EPC-…`). The revision shows the old version number,
  so 72 quotes read "R2" or "R3" with no R1 in the app (R1 is in the archive).
- 551 quotes kept their item list: panels, inverters, structure and each installation part. The
  old line prices were costs; each line now shows its sale amount (cost × (1 + old profit %)).
  "Our cost" is the old cost; "Margin" = subtotal − discount − cost (the new app's rule).
- 225 quotes had totals only. Each has two lines from its GST parts ("Panels, inverter and
  equipment" 5 % or 12 %, "Structure, installation and services" 18 %). The panel and inverter
  on the header are picked by the old brand + watts and the system size. 45 named no brand: the
  most used panel and the closest-size inverter were picked. Their notes say so.
- Notes (545 quotes): old internal / customer notes, each version's change summary, the
  customer's accepted-by name, and the totals-only remark.
- 312 sent quotes are past their valid-until date and stay Sent (owner Q7).
- 13 quotes: the old app stored a final price lower than its own breakdown (a discount given
  later). The stored final price is kept; the subtotal is set so the sums add up.
- Old payment milestones and completion weeks are kept inside the quotation snapshot for Step 16.

## Live QA (2026-12-09, practice app web + field)
- Quotations list shows the 776 old quotes. Accepted, sent, totals-only, two-inverter and society
  quotes open correctly; dark mode and phone width checked earlier on the same screen.
- PDFs build for old quotes (item list and totals-only).
- **Found and fixed (PR #18):** the PDF showed the raw structure key ("rcc_3x6") for old quotes.
  A quote with no saved rate card now takes the name from today's rate card ("3 X 6 Feet").
- **Found and fixed (script):** totals-only quotes with no brand got the most used inverter
  (3 kW) even for 5 kW systems. The inverter is now picked by system size first.
- Field app lead screen lists the old quote with its note.
- Actions on imported quotes (second QA round): list tabs and counts ("Showing 30 of 382"),
  search by old number, Edit notes, Revise (R2 draft at today's prices, old one replaced, notes
  carried), Mark rejected (reason shown, notes read-only), Create project dialog opens (not
  saved: Step 16), customer page lists the quote, dark mode and phone width. Send and Mark
  accepted were not clicked: the data has real customer phone numbers.
- **Found and fixed (PR #18, owner option 1):** the web lead page said "Create the quotation
  next" even when a quote was sent. Its card now names the latest quotation, its status and an
  Open quotation link; "Create quotation" shows only with no quote or a rejected one.

## For the owner / team
- 225 totals-only quotes show "Our cost ₹0" and the whole subtotal as margin: the old app kept
  no cost for them (cost 0 means "not known", as with Step 13 product costs).
- 27 old quotes had no structure type: they show "Custom structure".
- 2 quotes have a negative margin (the discount was larger than the old profit).
- All 382 accepted quotes sit under "Accepted, no project yet" until Step 16 links the projects.
- 8 voided accepted quotes belong to cancelled projects; they are archived, so in Step 16 those
  cancelled projects have no quotation in the app.
- Running the import again resets imported quotes to the old values. On switch day it runs once.

## Owner approval
Approved by the owner on 2026-12-09. Step 15 is done on practice; production runs it on switch day.
