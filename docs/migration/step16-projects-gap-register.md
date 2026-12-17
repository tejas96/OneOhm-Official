# Step 16 — Projects and tasks: gap register (old → new)

Counts from the old database copy (2026-12-09). ✓ = the new app has a place. ✗ = owner decides.
Rules already set: the new app is the reference. Old projects keep their **own** status, dates and
assignees. They are **not** run through the new app's workflow again. No message is sent
(no `outbox` rows).

## What the old app has
| Old table | Rows | New |
|---|---|---|
| projects | 383 (active 366 · completed 8 · cancelled 9) | Projects |
| project_tasks | 15,779 (live 14,340 · deleted 1,439) | Project tasks (new task list, see below) |
| workflow_steps | 50 | Archived — old task kinds; each maps to a new task or to history |
| project_team_members | 1,744 (live 1,607 on 381 projects) | Project team + project manager |
| change requests inside sites (`customer_properties.change_requests`) | 50 on 50 sites | Project / customer history notes (owner Q6) |
| project_chat_messages | 7 on 2 projects | Archive (owner Q7) |
| project_payment_terms, payment_milestones | 542 · 1,015 | → Finance step (owner Q5) |

## Projects ↔ Step 15 quotations
- 375 projects link to their accepted quotation from Step 15 (366 active · 8 completed · 1 cancelled).
- 8 cancelled projects had their quote voided; Step 15 archived those quotes. The new app needs a
  quotation on every project → these 8 go to the **archive file** (owner Q1).
- 7 accepted quotations have no old project. They stay "Accepted, no project yet".

## Project fields
| Old field | Filled | New app has it? |
|---|---|---|
| project number `PRJ-ONEOHM_EPC-2026-0001…0383` | 383 | ✓ New number `OH-2026-NNN` (owner Q4). Old number kept in a history note |
| name ("Customer - Site - 3kW") | 383 | ✓ Name is built from customer and site |
| description (always "converted from quote QT-…") | 383 | — nothing extra; the quote link covers it |
| site, customer | 383 | ✓ Step 14 id map |
| quote / contract version | 383 | ✓ Quotation (Step 15 id map) |
| type (residential 365 · commercial 14 · industrial 3 · apartment 1) | 383 | ✓ From the quotation's category |
| DISCOM office (on the site) | 383 | ✓ DISCOM (MSEDCL) |
| status | 383 | ✓ Kept: active / completed / cancelled |
| start date | 345 | ✓ Start date; empty → the project's created date |
| end date + quote weeks (mostly 4) | 349 | ✓ Target finish = old end date, else start + weeks (owner Q11) |
| priority (normal 348 · urgent 15 · high 14 · medium 6) | 383 | Archive (owner Q7) |
| progress % | 383 | — the new app works it out from tasks |
| cancel reason, loss reason, cancelled / settled at | 8 | Cancelled project → archive with reason |
| loan (site "wants loan") | 82 | ✓ Loan on. **Bank known on 5 only, amount on none** → ✗ **Q12** |
| project manager | 21 projects | ✓ Manager — **required in the new app** → ✗ **Q13** |
| report facts (40 kinds) | 110 | ✓ Project facts — see the fact table |
| created by / at | 383 | ✓ History note |

## Report facts (`projects.report_facts`, 110 projects)
| Old fact | Filled | New app has it? |
|---|---|---|
| sanction number / date, application number, purchase order no. / date | 103 · 91 · 29 · 46 | ✓ Same fact key |
| module serial numbers, make, wattage, model no., count, warranty, total kW | 61 · 7 · 40 · 19 · 5 · 4 · 36 | ✓ Same fact key |
| inverter make, make+model, year, total kW, charge controller | 16 · 48 · 103 · 8 · 98 | ✓ Same fact key |
| meter make / capacity / serial, cell maker, cell GST invoice, lightning arrester, CMC years, installed kW | 20 · 18 · 17 · 28 · 28 · 32 · 31 · 32 | ✓ Same fact key |
| signatory name / phone / email / designation | ~28 | ✓ The new app takes these from Settings → Company |
| RE source, project model, capacity type, arrangement type | 28 | ✓ The new app works these out from the project |
| earthing details (text, e.g. "3Ω, 4Ω, 3Ω") | 106 | ✗ **Q14** — new app has earthing resistance only |
| application date | 27 | ✗ **Q14** |
| agreement date | 21 | ✗ **Q14** |
| witness consumer / licensee name, licensee signatory | 24 · 3 · 2 | ✗ **Q14** |
| licensee address | 23 | ✗ **Q14** |

## Tasks
Live old tasks: done 7,898 · not started 6,406 · in progress 22 · blocked 14. 32–45 per project.
Assignee 13,347. Due date 10,618. Done date 7,227 (673 done tasks have no done date → last change date).

Owner rules (Q2, Q3, Q8–Q10):
- Each project gets the **new app's task list** (49 kinds, picked by type, DISCOM, loan, subsidy).
- A new task is **done on its old date** when its matching old step is done.
- A new task with no old step is **done** when a later task is done (on that later date).
- Open tasks: due date counted **from switch day**; the old due date goes in the task note.
- Open task assignee: the old one when they are active and have the role; else a team member with
  the role; else empty for the manager. (1,292 open tasks sit with people now inactive.)
- Old steps with no new task → **history notes** on the project.
- Old task history log, deleted tasks → archive.

### Old step → new task (✗ **Q15**: please check the "?" rows)
| Old step | Done / live | New task |
|---|---|---|
| DES-001 DSS Work | 283 / 383 | Site survey **?** |
| DES-002 Design Completed, DES-003 Design Confirmation | 260 · 258 | System design (date of the later one) |
| LIA-004 PM Surya Ghar Solar PV Application | 284 / 383 | Net metering application **?** |
| LIA-003 MSEDCL portal application + sanction number | 284 / 383 | MSEDCL sanction |
| LIA-007 Meter Testing Process | 231 / 383 | Generation meter test |
| LOAN-001 Loan Document Collection | 68 / 86 | Loan documents |
| LOAN-003 Loan File Submission | 67 / 87 | Loan submission |
| LOAN-005 Loan Sanctioned | 64 / 88 | Loan approval |
| LOAN-007 Final Disbursement | 50 / 87 | Loan disbursement claim |
| STORE-005 All Material Dispatch Confirmation | 271 / 383 | Dispatch material |
| EXEC-001 Block Work, EXEC-002 Fabrication Work | 194 · 252 | Structure installation (both done) |
| EXEC-005 Panel Installation | 248 / 383 | Panel installation |
| EXEC-004 Inverter Fitting | 242 / 383 | Inverter installation |
| EXEC-003 Electrical Work | 240 / 383 | Earthing and protection **?** |
| EXEC-007 Quality Control | 141 / 383 | Installation check and sign-off |
| LIA-09 DCR Certificate | 133 / 381 | DCR undertaking |
| EXE-012 Commissioning | 118 / 383 | Testing and commissioning |
| EXE-010 Generation Meter Installation | 167 / 383 | Install generation meter |
| EXE-008 QC Inspection | 201 / 383 | DISCOM inspection |
| EXE-0011 Net Meter Installation | 107 / 317 | Net meter installed |
| LIA-015 Handover Final File | 25 / 383 | Customer handover |
| LIA-014 Subsidy Application | 67 / 383 | Subsidy application |
| LIA-016 Subsidy Disbursement | 47 / 383 | Subsidy released |
| EXEC-006 "I Landing Check" | 224 / 383 | History note **?** |
| EXE-009 Release Order, EXE-011 Project Run / System Information | 163 · 152 | History note **?** |
| LIA-08 WCR, LIA-10 RTS portal upload, LIA-11 PM Surya Ghar upload | 202 · 145 · 114 | History note **?** |
| STORE-001…004 kit / inverter / panel dispatch, STORE-006 reverse pickup | ~290 · 93 | History note |
| LOAN-02 Jan Samarth, LOAN-002 bank account, LOAN-004 site visit, LOAN-006 first disbursement | 67 · 215 · 64 · 62 | History note |
| LIA-001/002/005 New change, LIA-006 Load extension, COR-001…006 change requests | ~220 · 239 · 10 | History note (owner Q3, Q6) |

New tasks with no old step (electricity details, purchase order, material reservation, subsidy
inspection, …) follow the "done when a later task is done" rule.

## Team
| Old field | Filled | New app has it? |
|---|---|---|
| team member | 1,607 live on 381 projects | ✓ Project team (only people moved in Step 12) |
| is project manager | 21 projects | ✓ Project manager (see **Q13**) |
| role name (free text, e.g. "Field, Execution") | 1,607 | Archive (owner Q7) — the new app uses each person's roles |
| rating, comment | 0 | — empty |

## DISCOM change requests inside sites (50)
Types: consumer name change 21 · name spelling 15 · load change 7 · new connection 5 · property type 1 · EV meter 1.
Status: pending 28 · converted to an old task 22. 23 are on project sites.
→ A **history note** on the project (or the customer when there is no project) with type, status,
new value and who asked (owner Q6). The team raises a new change request in DISCOM if needed.

## Seen in the app (practice DB, one sample)
Screenshots are outside the repo (`qa-backups/step16-screens/`; they show a customer name).
One sample project was made by hand from an imported accepted quote (practice DB `projects_shots`):
- Number `OH-2026-001`. Customer, manager, value, subsidy, effective cost and DISCOM show on top.
- Stage bar Survey → Subsidy. Tasks tab groups the 27 tasks by stage; each shows owner, due date and the facts it records.
- Reports tab lists the statutory reports and the facts each still needs.
- **Found:** the create dialog needs a project manager, and a lending bank + amount for loan projects.
  The import must fill these (Q12, Q13).
- The app queued 17 messages for this hand-made sample (log only). The import writes none.

## Questions for the owner
12. Loan projects (82): bank known on 5, amount on none. Move as loan with bank/amount empty for the
    team to fill, or as loan with "Other lender" and ₹0?
13. Project manager is required. 21 projects have one. For the other 362: one default manager you
    pick, or the team member who did most of the project's tasks?
14. Facts with no place (earthing text 106, application date 27, agreement date 21, witness and
    licensee names/address ~50): add as project facts, put in a history note, or archive?
15. Step mapping: are the "?" rows right?

## Owner answers (2026-12-09)
1. The 8 cancelled projects with a voided quote → archive file.
2. Tasks → the new app's task list; ticked done on the old date when the matching old step is done.
3. Old steps with no new task → history notes.
4. New project number (`OH-…`).
5. Payment plan → Finance step.
6. DISCOM change requests → history notes; the team raises new ones if needed.
7. Task history log, deleted tasks, chat, team role names, priority → archive.
8. Open tasks → due date counted from switch day; old due date in the task note.
9. New task with no old step → done when a later task is done.
10. Open task assignee → old person if active with the role, else a team member with the role, else empty.
11. Target finish → old end date, else start + quote weeks.
12. Loan projects (82) → loan on; the 5 known banks move; bank and amount empty on the rest for the team to fill.
13. Default project manager → **A.B. Jamdade** for the 362 projects with no manager and for the 11 whose old manager has left. Active old managers stay.
14. Facts with no place → **Add** as project facts (dev item below).
15. Step map → the best match above, and **every old step** (name, done or not, date, person) goes in one history note on the project, so nothing is lost if a match is wrong.

## Dev plan (needs owner OK before build)
Branch `feat/project-import-facts` from `feat/quotation-notes` (PR #18), in OneOhm-profile.
1. Add 7 project facts (`packages/domain/src/tasks/fact-fields.ts`): earthing details (text),
   application date (date), agreement date (date), witness — consumer name, witness — licensee name,
   licensee signatory name, licensee address (long). A stored earthing-details fact prints on reports
   in place of the one worked out from earthing resistance.
2. Project page → Reports tab: a read-only **"Recorded details"** list of every fact the project has,
   with its label, so staff can see old facts (today facts show only inside the task that records them).
   English messages in `apps/web/messages/en-IN`. Field app: no change (tasks there still show their facts).
3. Live QA on web (Reports tab, light + dark), then the import script.
