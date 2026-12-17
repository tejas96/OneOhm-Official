# Legacy OneOhm → new OneOhm: data mapping plan

Approved by the owner on 2026-12-07. Source: a read-only `pg_dump` of the old Fly database
`oneohm_epc` (Postgres 15, 72 tables, 49 with data), profiled on 2026-12-07. Target: the new
OneOhm schema (`packages/database/src/schema`, 112 migrations).

This file holds rules and counts only. It never holds personal data. The dump itself stays
outside the repo (`qa-backups/fly-old-db/`, chmod 600) and is never committed or uploaded.

## Principle

We do not copy tables. We move business facts and rebuild each record the way the new app
creates it (`ProjectCreationService.create`, `acceptInTx`, `person-invite`), keeping old money
totals exact. Anything not moved goes to a read-only archive file in the Oracle backup bucket.

## Order (one area at a time, each with a check report before the next)

1. Staff and roles
2. Catalog: products, brands, vendors, DISCOMs
3. Customers, sites and leads (+ follow-ups)
4. Quotations
5. Projects and tasks
6. Finance: milestones, receipts, expenses
7. Service tickets
8. Files (Tigris → RustFS)
9. Archive of everything dropped

Open questions for the client are raised in the step that needs them, not up front.

## Area rules

### 1. Staff and roles
- Source: `users` + `employee_profiles` (profile_kind staff/reseller) + `user_roles`.
- Target: `users`, `user_roles`, `person_work_settings`; reporting lines if known.
- 45 staff (23 active, 21 inactive, 2 archived), 1 reseller. Inactive → `status=inactive`;
  archived → not imported (archive only). 5 test users → dropped.
- Old bcrypt hashes cannot be used (new = scrypt): staff sign in by OTP or set a password.
- Role map (old → new key): sales_executive → sales · execution → execution ·
  field_worker → execution (or ic_partner when a crew, per person) · liaisoning → liaisoning ·
  loan → loan · accounts_manager → accounts · inventory_manager → store + procurement ·
  store → store · 1dispatch_team → dispatch · admin → admin · super_admin → super_admin ·
  pricing_viewer → (per person) · reseller → reseller. Customer role → not a staff role.
- Phones normalised to `+91[6-9]XXXXXXXXX`; must be unique among users.
- Department/designation text cleaned (typos, trailing spaces).
- Bank details → `employee_bank_details` only if the client agrees (question in step 1).
  Aadhaar/PAN: not migrated unless the client asks.
- No `outbox` rows (no welcome messages sent).

### 2. Catalog
- `products` (111) → `products`: brand as text, `category` from product type
  (solar_panel → panel, inverter → inverter, mounting_structure → structure), wattage and DCR from
  `specifications`. Prices: rupees numeric → paise; per-watt panel price × wattage → unit price.
  GST % → basis points. SKU generated when missing.
- `brands` (23): kept as product brand text (new system has no brand table).
- `vendors` (4) → `vendors`. Warehouses (1) → `stock_locations` if not already seeded.
- `discoms` (10, MSEDCL circles/divisions) → all map to the seeded `MSEDCL` DISCOM; the old
  circle/division name is kept on the site.
- Rate card, subsidy and installation pricing: not migrated (new system has its own seeded rules).

### 3. Customers, sites and leads
- `customer_profiles` (1,681) → `customers`; `customer_properties` (1,673) → `properties`
  (+ GPS when present, DISCOM, consumer number normalised and de-duplicated).
- A site with a project → customer + property, lead `won`.
- An open site (status active, no project) → `leads` at the stage its data shows:
  quote sent → `quoted`; survey done/scheduled → `survey_scheduled`; contacted → `contacted`;
  else `new`. Open leads need an owner (constraint `leads_open_has_owner`).
- A lost site → lead `lost` with `lost_reason_key` mapped (competitor, other, …).
- `followups` (1,334) → `lead_activities` (call/visit/follow_up); the newest pending one →
  `leads.next_action_*`. Bad dates (e.g. year 0026) → dropped or clamped.
- `lead_source` free text → nearest new `source` enum; the original text kept in the note.
- Duplicates (23 name+city pairs) are kept as separate records unless phones match.
- Customer Aadhaar: not migrated unless asked.
- Questions for step 3: which open leads to import (all, or active in the last N months), and
  the default owner for unassigned leads.

### 4. Quotations
- Accepted quote (383, one per project) → `quotations` status `accepted` + `quotation_lines` +
  `quotation_inverters`, rebuilt from `quote_snapshot.calculation` (panels, inverters,
  structure, installation). Totals forced to the old `final_price`/subsidy/GST so money matches.
- For each open lead: its latest `sent` quote → `quotations` status `sent`.
- Drafts (1,395), superseded versions, voided/deleted quotes → not migrated; their PDFs stay
  as documents.
- 789 old versions have totals but no line items → one summary line per category from totals.
- Numbers: new `OH-Q-YYYY-NNNN` series; the old quote number kept in the snapshot for search.
- Old GST split (5%/18% or 12%/18%) preserved through line tax rates.

### 5. Projects and tasks
- `projects` (383) → `projects` via the same steps as `ProjectCreationService.create`
  (facts, manager term, team, activity, audit), linked to the rebuilt accepted quotation.
- Tasks: fresh tasks from the new `task_templates` (filtered by type, DISCOM, loan, subsidy …),
  not the old rows. Each of the 49 old `workflow_steps` maps to a new template key; a new task is
  `completed` (with the old completion date) when its mapped old step is done. This puts every
  project at its true stage (stage is derived from open tasks).
- Old steps with no new equivalent (load extension, "new change" ×6, bank account opening,
  change requests) → `project_activities` history, not tasks.
- Open tasks get due dates from the switch date (no flood of overdue escalations); assignee =
  the old assignee when the role fits, else round robin in the project team.
- Status: completed (8) → completed; cancelled (9) → cancelled; "active" (366) → active, or
  completed/operational by the client's rule (question in step 5).
- 87 loan projects keep `loan=true`; their loan steps move with the tasks.
- `report_facts` (commissioning data) → `project_facts`.
- Chat (7 messages) → activity notes.
- Not migrated: soft-deleted tasks (1,439, rule_cleanup), task `activity_log` (archived).

### 6. Finance
- `payment_milestones` (active 990, ~₹7.07 Cr; paise) → `payment_milestones`; cancelled/waived
  not migrated. Status from allocations: paid / partly_paid / due / upcoming.
- `ledger_entries` receipts (457, ~₹3.62 Cr) → `payments` linked to milestones through
  `ledger_allocations`; reversals as reversal rows. Receipt numbers continue the
  `OH/RCPT/YYYY-YY/NNNN` series.
- Expenses (118, ~₹15 L): question in step 6 (paid payables, or archive only).
- `pending_ledger_entries`: 25 pending must be approved/rejected in the old system before switch day.
- Not migrated: `project_payment_terms` + legacy `payments` (frozen since July, already mirrored
  into the ledger), `loan_applications` (all empty placeholders).
- No journal rows are written: `backfillLedger` posts them on API start.
- Check: per project, milestone total, received and outstanding match old vs new to the paise.

### 7. Service tickets
- `service_tickets` (20) → `service_requests` (+ status history as activity); photos → documents.

### 8. Files
- `documents` (4,395 live, ~2 GB on Fly Tigris) → copied object by object into RustFS under the
  new key format `{scope}/{uuid}/{name}.{ext}`, then a `documents` row with category mapped from
  the old tag (Aadhaar spellings unified, quote_pdf → quotation, receipt_pdf → payment_proof, …),
  linked to customer / property / project / quotation. Missing MIME types detected from content.
- Properties' `documents` JSON duplicates the table: de-duplicated by URL.
- 22 orphan loan documents → attached to the customer.

### 9. Archive (not migrated, kept read-only)
notifications, security_events, audit_logs, task activity logs, BOM (rebuilt from quotes),
legacy payment tables, loan_applications, draft quotes, deleted rows. Exported as JSON/CSV,
compressed, stored in the Oracle bucket `oneohm-backups` under `legacy-archive/`.

## Data-quality rules the converter applies
- Money: rupees numeric → paise bigint (rounded half up); paise tables kept; signed ledger
  amounts → positive payment rows + reversal rows.
- Task names: from `workflow_steps` (99.9% of task `name` values are empty).
- Phones: E.164; invalid → kept in a note, record flagged in the check report.
- Free text normalised: lead source, department, designation, document tags, role codes.
- Every converted record keeps its old id in an import map, so a run can be undone and any number
  can be traced back. An area is imported once; a second run is blocked.

## How it runs
- A converter script reads the old dump (scratch Postgres) and writes into a new-OneOhm database.
- Runs area by area; each area prints a check report (counts, money totals, rejected rows).
- Practice runs on a copy on the Mac, then on a copy on Oracle; switch day repeats the last
  clean run against a fresh dump.
- Side effects off during import: no `outbox` rows, no WhatsApp/SMS, no overdue flood.
