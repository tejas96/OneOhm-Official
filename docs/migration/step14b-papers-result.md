# Step 14b — customer papers: practice result (2026-12-22)

Script: `tooling/legacy-import/src/03b-papers.ts`. Rules: `specs/papers-decisions.md`. Practice copy on
the Mac, old data of 22 December.

| Old files | Count |
|---|---|
| Moved | 2,930 (1,019 MB) |
| The same file added twice, kept once | 58 |
| Gone from the old storage | 1 |
| For later steps (project papers 1,057, receipts 355, quote PDFs 298, payment proofs 23) | 1,733 |
| Deleted in the old app | 123 |

Folders: site photo 1,061 · ID and KYC 590 · invoice 550 · electricity bill 540 · bank and loan 48 ·
staff only (stock papers, lists) 40 · subsidy 36 · DISCOM 29 · quotation 17 · property 16 · DCR 2 · WCR 1.
43 papers have an unclear label: staff only, on the list `reports/papers-to-sort-….md`.

## Checked
- All 2,930 files read back equal to the old ones, and opened through the app.
- Three customers signed in: they see their own papers, never a stock paper or a site photo.
- One imported lead was quoted, accepted and made a project: its bill, photos and bank paper moved to
  the project, the ID papers stayed on the customer, and the checklist shows ID, bill and survey.
- A second run, a run before the customers, the wrong storage and an undo in the wrong order are
  refused. A run stopped half way saved nothing, and the next one finished without stray files.
- Undo removed every row, file and preview.

## Found in step 3 while testing, and fixed
Every imported lead, customer and site was saved unchanged through the app. The app refused some sites:
- Two sites of one customer had the same name (28 customers). The next one gets a number: "Sangli 2".
- A consumer number without digits (2) and an address of 2 letters (1). The number goes to the lead's
  notes; the address gets its city.
- Consumer numbers are now stored the way the app stores them, without spaces and dashes.

## Timed jobs with the imported leads (throw-away copy)
No message to a customer. The morning job makes one in-app alert per lead due that day or the next
(1,021), also for the 438 leads of people who left. It runs once a day at 08:30, so the import goes in
after that. From the next morning the app also sends its normal daily summary to staff with work.
