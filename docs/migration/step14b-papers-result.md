# Step 14b — customer papers: practice result (2026-12-22)

Script: `tooling/legacy-import/src/03b-papers.ts`. Rules: `specs/papers-decisions.md`. Practice copy on
the Mac, old data of 22 December.

| Old files | Count |
|---|---|
| Moved | 2,946 |
| The same file added twice under one label, kept once | 42 |
| Gone from the old storage | 1 |
| For later steps (project papers 1,057, receipts 355, quote PDFs 298, payment proofs 23) | 1,733 |
| Deleted in the old app | 123 |

Folders: site photo 1,076 · ID and KYC 591 · electricity bill 540 · invoice 523 · staff only (stock
papers, lists, unknown invoices) 67 · bank and loan 48 · subsidy 36 · DISCOM 29 · quotation 17 ·
property 16 · DCR 2 · WCR 1. 70 papers have an unclear label: staff only, on the list
`reports/papers-to-sort-….md`. The one lost file is an Aadhaar card; its site has another one.

## Checked
- All 2,946 files read back equal to the old ones, and opened through the app.
- Three customers signed in: they see their own papers, never a stock paper or a site photo.
- One imported lead was quoted, accepted and made a project: its bill, photos and bank paper moved to
  the project, the ID papers stayed on the customer, and the checklist shows ID, bill and survey.
- Refused: a second run, two runs at once, a run before the customers, the wrong storage, an undo in
  the wrong order, and a lost old file nobody confirmed (`PAPERS_BROKEN_OK`).
- Killed, database connection cut, storage stopped, each half way: no row was saved, and the next run
  finished without stray files.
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

## For step 16 (projects)
The app moves a home's papers to its project when a lead becomes one (`project-lead-papers.ts`).
`05-projects.ts` makes projects itself, so it must do the same: set `project_id` on the site's papers,
not on ID papers. Its undo must set it back to null first, because deleting a project deletes its
papers.
