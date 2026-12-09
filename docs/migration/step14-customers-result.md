# Step 14 — customers, sites and leads: practice result (2026-12-09)

Script: `tooling/legacy-import/src/03-customers.ts` (+ `customer-import.ts`, `customer-history.ts`,
`customer-map.ts`, `customer-notes.ts`). Target: fresh practice DB on branch `feat/customer-fields`
(migrations 0115–0116) after Steps 12–13. Run twice: the second run changes nothing and still adds up.

| Old table | Old | Moved | Skipped | Failed |
|---|---|---|---|---|
| customer_profiles | 1,681 | 1,681 | 0 | 0 |
| customer_properties (sites) | 1,673 | 1,673 | 0 | 0 |
| followups | 1,334 | 1,334 | 0 | 0 |

Leads: 1,788 (one per site + 115 customers with no site), every stage count matches the old data:
Won 382 · Lost 53 · Quoted 381 · Survey 116 · Contacted 489 · New 367.

## What landed
- Customers 1,681 (148 as organisations: society, commercial, industrial or institutional sites).
- Sites 1,673: DISCOM office on 579, GPS on 811, consumer number on 1,139, sanctioned load 958,
  phase 1,345.
- Every open lead has an owner (assigned person, else creator). 428 open leads carry their next
  follow-up from the latest pending old follow-up.
- Lead history 2,077 lines: 1,334 follow-ups, site visits, and "Old survey" lines.
- Temperature on 1,673 leads; wants a loan on 212, bank name on 12.
- Aadhaar: 79 stored encrypted. **3 failed the Aadhaar check** and were left empty — the team
  re-enters them from the card (Edit customer).
- Customer groups: 27 created from the old group names. Some look like the same group typed
  differently (e.g. several spellings of one person's reference) — merge them in Settings →
  Customer groups.
- Alternate phone → customer contacts (14).
- Old source, referral text, old codes, current load, meter number, behind-the-meter and
  not-main-site flags → the lead's notes.

## District (not in the old app, required in the new one)
Taken from the PIN code: 4160–4162 Kolhapur; 4153–4154 and 4163–4164 Sangli; 4150–4152 and 4128
Satara. 18 sites with other PIN codes got their city as the district — check them in the app.

## Not in this step
DISCOM change requests saved inside 50 sites → Step 16 (projects). Documents on 125 sites → Step 8
(files).

## Live QA (2026-12-09)
Clicked through in the practice app with the imported data (web and field app):
- Lead page: temperature and loan/bank changes save, and each writes a history line
  ("Temperature: Hot → Cold.", "Wants a loan, bank: …", "No longer wants a loan.") — added in this QA.
- **Found and fixed:** 925 open leads had no next follow-up, so the new app refused any change to
  them. Owner: they are now due on switch day (note "Follow up — no date in the old app").
  Expect a long "to follow up today" list on switch day.
- **Found and fixed:** old bank names now link to the Lending partners list when the bank is listed
  (7 of 12); others stay as typed.
- Survey lines read "roof area sq ft: 400", not "400.00".
- Edit customer: group change, Aadhaar replace and remove (audit logged). Settings → Customer
  groups: rename, merge (customers move, old group archived), archive. Customers list group filter.
- Won, lost (reason + Reopen), no-site and multi-site leads show correctly. Dark mode checked.

## For the owner / team
- 188 customer names are in ALL CAPITALS as typed in the old app (e.g. "ABHAY VIJAY KALANTRE").
- 14 customers have the same site entered twice (same address and consumer number) — the team
  checks and archives the extra one; nothing was removed by the import.
- Running the import again resets imported fields to the old values, over edits made in the new
  app. On switch day it runs once, before staff start using the app.
