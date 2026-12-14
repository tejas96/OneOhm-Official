# Spec: catalog additions (legacy-import gap, Step 13)

Owner decisions: `docs/migration/specs/catalog-decisions.md` (2026-12-08). Rule: every added
field is used somewhere, not only stored. Additive migration `0114_catalog_fields` only.
Branch: `feat/catalog-fields`, on top of `feat/staff-profile-fields` (PR #14).

## 1. Product fields

| Field | Applies to | Rule | Where it is used |
|---|---|---|---|
| Model number | all | text ≤ 60 | Product form and list; product pickers (search by model); quotation line ("Model SUN-10K-G"); fills the "inverter make" / "panel make" report facts with make + model |
| Description | all | text ≤ 300 | Product form; hint under the product in quotation pickers so sales pick the right one. Not printed |
| Wattage range (min–max Wp) | panels | min ≤ wattage ≤ max, 100–1000 | Product list and quotation line show "600–620 Wp"; price per panel uses the lowest (import rule); warning when a panel serial is logged with a wattage outside the range |
| Performance warranty (years) | panels | 1–40, ≥ product warranty | Product form; quotation specs line "12-year product, 30-year performance warranty"; the warranty record at commissioning uses it, else the company value in Settings → After-sales → Warranty (same as product years today) |
| Phase (single / three) | inverters | enum | Product form, list, picker label "5 kW · 1-ph"; quotation warning when the inverter phase differs from the site's phase (the site already records phase) |
| MPPT channels | inverters | 1–24 | Product form; quotation specs line for the inverter |
| Voltage | inverters | text ≤ 40 | Product form; quotation specs line for the inverter |

Fields show only for their category (like wattage and DCR today). Not tied to behaviour beyond
the two warnings (phase, wattage range); both are warnings, never blocks.

## 2. DISCOM offices

The old app kept 10 MSEDCL division offices; 579 customer sites point to one.

- New table `discom_offices`: DISCOM (MSEDCL…), circle, division, sub-division (optional),
  in-charge name and mobile for circle and division, office address, active.
- **Entered in**: Settings → DISCOMs and subsidy → a DISCOM → "Offices" list (add / edit /
  archive). Admin and Liaisoning can edit.
- **On the customer site**: after picking the DISCOM, an optional "DISCOM office" picker shows
  only that DISCOM's offices. Changing the DISCOM clears the office.
- **Used in**:
  - DISCOM desk: filter and group by office (liaisoning works office by office); the office's
    in-charge and a call button on the project row.
  - Report templates: new facts `discom_office`, `discom_circle`, `discom_office_address`
    (e.g. "To, Executive Engineer, Sangli Urban Division").
  - Project page: the office under the DISCOM name.
- **Privacy**: in-charge names and mobiles are seen by staff with DISCOM desk access only; never
  sent to customers.
- **Edge cases**: office archived → sites keep it (shown "archived"), not offered for new sites;
  a site with no office works as today; duplicate office name under one DISCOM refused.
- **Import**: the 10 offices go under MSEDCL; each of the 579 sites gets its office (customer
  step). "Kolhapur`" and lower-case names are tidied (shown in the report).

## 3. Stock location contact

- New columns on `stock_locations`: contact person, mobile (Indian), email.
- **Entered in**: Inventory → Stock location form.
- **Used in**: dispatch note / delivery challan "From" block (store contact and mobile); call
  button for the site crew on the field app dispatch card.
- Edge: empty → papers show the company phone as today.

## 4. Structure kinds as a list

Today the 5 structure kinds (RCC elevated, tin shed, aluminium rail, ground mount, custom) are
fixed in code. The old app had 7, with different prices per kW.

- Structure kinds become a list in Settings → Rate card: add, rename, archive. Each kind keeps
  today's setup (per-kW price and cost, parts, crew, cable runs).
- The 5 current kinds stay as they are; quotations already made keep their kind.
- Import adds the 7 old kinds with their old per-kW price (old base × cost multiplier):
  Elevated 3x6 ₹4,200 · Elevated 6x9 with walkway ₹7,000 · Super elevated 10x14 ₹8,400 ·
  Elevated 7x9 with metal sheet ₹11,900 · Metal sheet triangular ₹3,600 · Aluminium rail ₹840 ·
  Ground mount ₹7,000. The two that match existing kinds (aluminium rail, ground mount) update
  those kinds' prices instead of adding duplicates.
- Used in: quotation structure picker, survey (roof → suggested kind), quotation print.
- Edge: an archived kind is not offered for new quotations; old quotations still show it.

## 5. Impact and tests

- API: products create/update/read; discom offices CRUD + site picker; stock locations.
- Web: product dialog and list, quotation pickers and warning, DISCOM settings, site form,
  DISCOM desk filter, inventory location form. Field app: dispatch card call button.
- PDFs: quotation specs line; dispatch note From block.
- Tests: field rules; phase and wattage warnings; office belongs to the site's DISCOM;
  warranty record uses product performance years.
- Effort: about 3–4 developer-days (structure list adds about 1 day).
