# Spec: customer and lead additions (legacy-import gap, Step 14)

Owner decisions: `docs/migration/specs/customers-decisions.md` (2026-12-09). Rule: every added field
is used somewhere, not only stored. Additive migration only. Branch: `feat/customer-fields`, on top
of `feat/catalog-fields`.

## 1. Customer Aadhaar (82 old customers)
- **Stored** encrypted (AES-256-GCM, same key and pattern as staff Aadhaar: `PEOPLE_ENCRYPTION_KEY`),
  with the last 4 digits for display. 12 digits, Verhoeff check.
- **Entered in**: Edit customer sheet → "Aadhaar" (and the Convert-to-customer dialog, optional).
- **Shown**: masked `XXXX XXXX 1234` on the customer page; "Show" reveals it for Admin, Accounts,
  Liaisoning and Super Admin only; each reveal writes an audit row.
- **Used**: fills the report fact `consumer_aadhaar_number` (Work Completion Report and other DISCOM
  forms) when a project is created, so staff stop typing it.
- **Never**: in search, exports, WhatsApp, SMS or the customer app.
- Import: invalid old numbers (bad checksum) are listed in the check report and left empty.

## 2. Lead temperature (hot / warm / cold)
- **Field** on the lead; optional; default empty for new leads.
- **Entered in**: New lead dialog, lead page (Stage card), field app lead form.
- **Used**: a coloured tag in the Leads list and lead page; a "Hot / Warm / Cold" filter in Leads
  (web) and the field app; sales sort hot leads first in "Follow-up due".

## 3. Wants a loan + financing bank (212 / 12)
- **Fields** on the lead: "Wants a loan" (yes/no) and "Bank" (pick from the Lending partners list,
  or free text when the bank is not listed).
- **Entered in**: New lead dialog, lead page, field app lead form.
- **Used**: a "Loan" tag in the Leads list; filter "Wants a loan" so the loan team sees them early;
  when the lead is won, Create project starts with Loan ticked and the bank picked.

## 4. Customer groups (128 old customers, e.g. housing / Gharkul groups)
- **New list** `customer_groups` (name, optional note, active) and `customers.group_id`.
- **Entered in**:
  - Add site and Edit site forms: a "Group" picker (owner) — choose a group, or type a new name to
    create it on the spot. The group belongs to the customer, so all their sites show it.
  - Edit customer sheet: the same picker.
  - Settings → Customer groups: rename, merge, archive.
- **Used**: group name on the customer page and lead page; "Group" filter in Customers and Leads;
  the customer count per group in Settings.
- Edge: archived group stays on its customers, not offered for new ones; one group per customer.

## 5. Import-only notes (no new fields)
- Old survey (176 sites): one lead history entry "Old survey: roof RCC, condition good, …, roof area
  1,200 sq ft, rooftop 5 kW".
- Small site fields (current load, meter number, behind-the-meter, primary flag, CUST-/PROP- codes):
  one block in the lead notes.

## Impact and tests
- Migration `0115_customer_fields`: `customers.aadhaar_enc`, `customers.aadhaar_last4`,
  `customers.group_id`, `customer_groups`, `leads.temperature`, `leads.wants_loan`,
  `leads.loan_bank_partner_id`, `leads.loan_bank_name`.
- API: customers, leads, project creation (loan prefill, Aadhaar fact), reports fact.
- Web: customer sheet, site forms, lead dialogs and list filters, Settings → Customer groups.
  Field app: lead form fields and filters.
- Tests: Aadhaar rules and masking; reveal roles and audit; group create-on-the-spot; filters;
  loan prefill on Create project.
- Effort: about 2–3 developer-days.
