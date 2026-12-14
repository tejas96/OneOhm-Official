# Spec: staff and reseller profile fields (legacy-import gap, Step 12)

Decided by the owner on 2026-12-07: add these old-system fields to the new OneOhm before the
staff import. Old passwords: keep the new app's current way (OTP on mobile; "First time here, or
forgot your password?" sets a web password). Directors get `admin`.

### Owner decisions (2026-12-07, round 2)
- Photo shows in: all 27 web places with initials today, the web places that show only a name,
  the field app, and the WhatsApp visit message (needs a Meta template with an image header).
  Not in the customer app for now.
- Build: birthday card on Today; "with us since" + work anniversary; "lives near the site" hint
  when assigning; alternate phone as emergency contact with a call button.
- No behaviour changes for now (leave pro-rating, travel from home, experience in auto-assign,
  staff bank transfers: not turned on).
- Gender and staff Aadhaar: kept as HR records (no screen uses them).
- Department: covered by roles (not added). Suggested roles: all correct.
- 21 inactive staff: imported as inactive. 2 archived users who never logged in: skipped.
- "Dispatch Team": kept as one user for now; real dispatch people are added in the app later.
- Experience and profession: shown on the person card (HR record).
- Reseller firm (company, code, contact person, GSTIN): shown on the person card AND on the
  Resellers page (Team → Resellers: the reseller's row and detail), only for resellers.
- Staff bank: person card (HR, Accounts, Admin, Super Admin only, masked) and the Accounts export.

## 1. What

**Personal (every staff member, partner and reseller)**
| Field | Rule |
|---|---|
| Date of birth | date, in the past, age 16–80 |
| Gender | female / male / other / prefer not to say |
| Address | line, city, state (default Maharashtra), 6-digit pincode |
| Alternate phone | Indian mobile, not the same as the main mobile |
| Joining date | date, not in the future; shown with the existing "last working day" |
| Profile photo | JPEG/PNG/WebP ≤ 5 MB, square crop; replaces initials where set |
| Experience | whole years 0–60 |
| Current profession | short text ≤ 80 chars |

**Identity and bank (sensitive)**
| Field | Rule |
|---|---|
| Aadhaar | 12 digits, Verhoeff check; shown masked `XXXX XXXX 1234` |
| PAN | `AAAAA9999A`; shown masked `XXXXX1234X` |
| GSTIN | 15 chars, state code + PAN inside it must match PAN when both set |
| Bank | account holder name, account number (9–18 digits, typed twice), IFSC (`AAAA0XXXXXX`), bank name (from IFSC) |

**Reseller only (shown only when the person has the Reseller / Promoter role)**
| Field | Rule |
|---|---|
| Company name | ≤ 120 chars |
| Company code | ≤ 30 chars, unique among resellers |
| Contact person | name ≤ 80 chars |
| GSTIN | as above (the reseller's firm) |

Reseller bank/UPI/PAN for commission payouts already exist (Finance → Payouts → payout details);
we reuse them, not duplicate them. The staff bank fields above are for salary only.

## 2. Where it is entered (web, Team → People)

- **Add person / Edit person sheet**: new collapsible sections under Details:
  "Personal" (all staff), "Identity and bank" (only people with HR, Accounts, Admin or Super Admin
  see and edit it), "Reseller firm" (only when Reseller / Promoter is ticked; appears and
  disappears as the role is ticked).
- **Profile photo**: avatar button at the top of the sheet; upload/replace/remove.
- **Field app (mobile)**: "My profile" shows own personal fields read-only, photo editable.
  No identity/bank on mobile.

## 3. Where it is used (code audit 2026-12-07; owner rule: every field must be used, not only stored)

### Profile photo — everywhere a person shows (initials stay as the fallback)
- One change in the shared pieces: `Avatar` (`packages/design-system/src/web/data/avatar.tsx`) gets a
  `photoUrl`; field `InitialsBadge` (`apps/field/src/components/initials.tsx`) likewise; the shared
  person reference `userRefSchema` (`packages/api-contracts/src/schemas/crm.schema.ts`) and its 13 local
  `{id, fullName}` copies gain `photoUrl`.
- Web, 27 places today: account menu, mobile menu; Team people, attendance, corrections, workload,
  leave queue/history, points standings/recent/suggestions; project card manager, task card, assign
  dialog, control-room task table, room facts, team panel, task panel; leads owner; site visits,
  travel claims; service technician; contractor crew; document "uploaded by".
- Web, name-only today → add the photo: bonuses, monthly review, reseller performance, commissions
  table, cover requests, project team sheet/field, command-centre task board and risk cards, service
  tickets, purchase requests, announcements (tab + Today banner).
- Field app: profile screen, leave impact/backup cards; add to lead owner/activity, task timeline/notes,
  cover card, announcements, service report, Today greeting.
- Customer app: "Your contact" card, per-person star ratings, payments contact, and the visit line
  ("who is coming") — customers see the face of the person coming to their home.
- Side fix: one colour rule for initials (today 4 different ones; `users.avatar_swatch` is unused).
- Optional: WhatsApp "visit booked" / "share crew contact" message with the technician's photo
  (needs a Meta template with an image header).

### Other fields (proposed uses; behaviour changes need the owner's OK)
| Field | Proposed use | Changes behaviour? |
|---|---|---|
| Date of birth | Birthday card on Today (web + field) for the team; optional auto announcement | No |
| Joining date | "With us since" on the person sheet; work-anniversary card on Today | No |
| Joining date | Pro-rate leave days in the joining year (today everyone gets a full year) | Yes |
| Address / pincode | Personal base for travel pay (today trips start at the company office) | Yes |
| Address / pincode | "Lives near the site" hint in the assign dialog | No |
| Alternate phone | Shown with a call button in the person card; used as emergency contact | No |
| Experience | Shown in the assign dialog; tie-break when two people have the same workload | Small |
| Current profession | Shown beside designation (e.g. for partners/crews) | No |
| Gender | HR record only — no screen or message uses it (messages greet by first name) | No |
| Staff bank | Pay employee bills (bonuses, travel claims) by RazorpayX bank transfer, like vendors | Yes (new) |
| Staff PAN | HR record (staff payments carry no TDS today) | No |
| Staff Aadhaar | HR KYC record only — no statutory report uses staff Aadhaar | No |
| Reseller company, contact, GSTIN | Shown on Resellers performance, commissions table, reseller earnings screen; new commission statement PDF | No |
| Reseller bank / UPI / PAN | Already exist in payout details — reused, not duplicated | No |

- Search: never by Aadhaar/PAN/bank (privacy).

## 4. Privacy and security

- Aadhaar, PAN, account number encrypted at rest (AES-256-GCM, reuse `packages/marketing/src/secrets.ts`
  pattern with a new key `PEOPLE_ENCRYPTION_KEY`; production refuses to start without it).
- Stored with a last-4 column for masked display; full value only on an explicit "Show" by
  HR/Accounts/Super Admin, and each reveal writes an `audit_log` row.
- Never in exports except the Accounts payroll export; never in WhatsApp/SMS.
- Photo stored in the private bucket like other documents; served through signed links.

## 5. Data model

- New table `person_profiles` (1:1 with `users`): personal fields + reseller firm fields.
- New table `person_identity` (1:1 with `users`): encrypted Aadhaar/PAN/account number, their
  last-4 columns, IFSC, bank name, holder name, GSTIN, `updated_by_user_id`, `updated_at`.
- `users.avatar_document_id` → `documents` (category `profile_photo`, new).
- Migration `0112_person_profiles` (additive only; no change to existing columns).

## 6. Legacy import (what fills it)

| Old | New | Old count |
|---|---|---|
| date_of_birth, gender, address/city/state/pincode, alternate_phone, joining_date, years_of_experience, current_profession | person_profiles | 3 / 5 / 3 / 2 / 1 / 0 / 0 |
| avatar_url | photo (file copied from Tigris) | 1 |
| aadhaar_number, pan, bank_name, account_number, ifsc_code, account_holder_name, gstin | person_identity (encrypted) | 0 each |
| company_name, company_code, contact_person_name (+ gstin) | person_profiles reseller firm | 1 (Akshay Patil) |

## 7. Edge cases

- Reseller role removed later: firm fields hidden, kept (shown again if the role returns).
- Person has both staff and reseller roles: both sections show.
- Duplicate alternate phone = another user's main mobile: warning, allowed.
- Invalid old values (bad Aadhaar checksum, short pincode): imported into a "needs review" list
  in the check report, field left empty, not silently dropped.
- Person removed (left): profile kept read-only; identity visible only to Super Admin.
- Photo upload fails: initials stay; retry.
- Encryption key rotated: re-encrypt script; missing key in production → API refuses to start.

## 8. Impact and tests

- API: people module (create/update/read), new identity endpoints with role checks, audit on reveal.
- Web: person sheet sections, avatar component used across Team, chips, assignee pickers.
- Field app: My profile screen.
- Reseller commission PDF template.
- Tests: role-gated read/write of identity fields; masking; Verhoeff/PAN/GSTIN/IFSC validation;
  conditional reseller section; avatar fallback; acceptance scenario "HR adds bank + Aadhaar, Sales
  cannot see it"; import script fills profiles and reports invalid values.
- Effort estimate: fields + storage + forms 2–3 developer-days; photo everywhere (~45 places, 3 apps) +2 days; each "behaviour change" use 0.5–1 day.
