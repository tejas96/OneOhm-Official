# Step 14 — Customers, sites and leads: gap register (old → new)

Counts from the old database copy (2026-12-09). ✓ = the new app has a place. ✗ = owner decides.
Owner rules already set: bring **all** leads with their real stage; owner = assigned person, else
creator, else empty; bring customer Aadhaar. The new app is the reference (old logic not copied).

## What becomes what
| Old | Count | New |
|---|---|---|
| customer_profiles | 1,681 | Customers (name = first + middle + last) |
| customer_properties (sites) | 1,673 | Customer sites, and **one lead per site** |
| customers with no site | 115 | A lead with no site yet |
| followups | 1,334 | Lead history; the newest pending one = the lead's next follow-up |

Lead stage, from the old data (no guessing):
| Old site | New stage | Count |
|---|---|---|
| has a project | Won | 382 |
| status lost | Lost (reason kept) | 53 |
| quote sent or accepted | Quoted | 381 |
| survey or site visit done | Survey | 116 |
| has a quote draft or a follow-up | Contacted | 470 |
| none of these | New | 271 |

Owner: 1,673 sites all get an owner — 317 from the assigned person, 1,356 from the creator; none empty.

## Customer fields
| Old field | Filled | New app has it? |
|---|---|---|
| first / middle / last name | 1,681 / 997 / 1,663 | ✓ Name |
| phone | 1,681 | ✓ Mobile |
| email | 162 | ✓ Email |
| alternate phone | 14 | ✓ Family contacts (customer contacts) |
| aadhaar number | 82 | ✗ **Add** (owner: bring it) |
| lead source (free text, e.g. "director Reference", village names) | 1,330 | ✓ Source (nearest of: manual, employee, reseller, referral, website…) + original text in notes |
| referral code (free text names) | 164 | ✓ in lead notes (no customer to link) |
| status (lead / prospect / active / inactive) | 1,681 | ✓ Lead stage (from the site data above) |
| assignee | 344 | ✓ Lead owner |
| customer code (CUST-…) | 1,384 | ✗ |
| group code / group name (e.g. Gharkul groups) | 128 | ✗ |

## Site fields
| Old field | Filled | New app has it? |
|---|---|---|
| site name, address, city, state, pincode | 1,673 | ✓ Site label and address (state spellings fixed) |
| site type (residential 1,513 · commercial 126 · apartment 19 · industrial 10 · institutional 5) | 1,673 | ✓ Subsidy category (home / society / commercial) |
| consumer number | 1,139 | ✓ |
| consumer name (on the bill) | 636 | ✓ Meter holder name |
| connection type | 1,345 | ✓ Supply phase |
| sanctioned load | 958 | ✓ Sanctioned load |
| GPS | 811 | ✓ Site location |
| DISCOM + office | 579 | ✓ DISCOM and DISCOM office (built in Step 13) |
| lost reason + loss reason | 57 / 51 | ✓ Lost reason |
| notes, site notes | 148 / 60 | ✓ Lead notes |
| site visit done / by / on | 342 / 503 / 342 | ✓ Lead history entry "Site visit done" |
| documents | 125 | → Step 8 (Files) |
| lead temperature (hot 1,282 · warm 362 · cold 29) | 1,673 | ✗ |
| wants loan (yes 212) · financing bank | 1,673 / 12 | ✗ on a lead (the project has a loan flag) |
| survey done / by / on | 154 / 271 / 154 | ✗ (new survey lives on a project) |
| survey details: roof type, roof condition, unloading area, orientation | 176 | ✗ |
| roof area · rooftop / ground capacity kW | 328 / 74 / 61 | ✗ |
| current load (free text) | 47 | ✗ |
| meter number | 28 | ✗ (new app records the generation meter on the project) |
| net metering / behind the meter | 3 behind the meter | ✗ |
| primary site flag | 428 not primary | ✗ |
| site code (PROP-…) | 1,377 | ✗ |
| DISCOM change requests (inside the site) | 50 | ✓ DISCOM change requests (new app has them) |

## Follow-up fields
| Old field | Filled | New |
|---|---|---|
| type (meeting / reminder / visit / task), subject, notes, outcome | 1,334 | ✓ History entry (kind + text) |
| scheduled at, status, completed at | 1,334 / 650 | ✓ Pending → next follow-up; done → history with its date |
| assigned to | 1,334 | ✓ History "by" person |
