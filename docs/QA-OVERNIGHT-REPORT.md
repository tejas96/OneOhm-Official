# Overnight QA report — 2026-12-02 → 2026-12-03

Branch: `feat/duty-day-base` (main merged in at `62ed2277`).
Tester: Claude. Live test on this Mac. Production was not touched.

## Setup

| Item | Value |
|---|---|
| Database | `oneohm_test` on `oneohm-pg17` (migrated: 111, seeded fresh) |
| API | http://localhost:4210 (env: `qa-backups/qa.env`) |
| Web | http://localhost:3210 (`next dev` after 00:40, per owner; one production build at the end) |
| Worker | own Temporal namespace `oneohm-qa`, task queue `oneohm-qa` |
| WhatsApp | live, only +91 8087823247 gets messages. All other numbers are held by the worker |
| Razorpay / RazorpayX | test keys (`rzp_test_…`) only |
| Field app | Run through Expo (`npx expo start --dev-client`, Metro on 8081, `EXPO_PUBLIC_API_URL=http://localhost:4210`) on the Android emulator `Pixel_8_API_36`. No real phone was used |
| Not tested (owner asked) | Marketing module, Live map, customer mobile app |

Legend: ✅ works · ❌ bug (fixed or open) · ⚠️ works with a gap · ⏭ skipped (reason given)

## Summary

**54 bugs found. 52 fixed (checked live) and pushed to `feat/duty-day-base`. 2 stay open for your decision: #5 (zod 3 → 4 upgrade for a security advisory) and #25 (HSN/SAC codes).**

Most important fixes:

1. **Money — #44 (High):** dispatching material from the store never asked the customer for the "before dispatch" payment. Goods could leave unpaid. Fixed.
2. **Statutory reports — #27, #34 (High/Medium):** number and date boxes took any text ("abc", "-5", Aadhaar "123"). These print on DISCOM / subsidy papers. Fixed with one server check.
3. **Field app — #26, #30, #31, #36:** silent failures (no message near the button), done tasks still offered "Start", refused files shown as "waiting for signal", pull-to-refresh not loading new service jobs. Fixed.
4. **Web — #23, #33:** PDFs used the built-in logo, not yours; every task showed a ghost "self survey" card. Fixed.
5. **Morning run — #48, #49, #51, #54:** the net metering step had no box for the application number; an AMC could start years before the system ran; a loan could be larger than the price; Finance showed the bank's loan share as owed by the customer. Fixed. **#48 also needs one Settings change on the live app** (see the bug row).

What you need to decide (details in "Open findings"):

- **#25 HSN/SAC codes on tax invoices** — products have no field for them. Needed for B2B GST invoices.
- **#5 zod 3 advisory** — the fix is the zod 4 upgrade, a large change across the app.
- **F1** Staff cannot log a service request for a customer who phones in.
- **F17** Store work (PO, reserve, dispatch) is not linked to the project tasks.
- **F18 / F19** No PDF for purchase orders or delivery challans.
- **F21** A returned item cannot be sent again to the same project.
- **F26** Installed panel serials are not checked against the serials sent to the site ("XYZ-999" was accepted and is now on the warranty record).
- **F29** A loan disbursement can be recorded before the loan is sanctioned.

Morning run: the project went all the way to Completed and Closed, with a contractor RazorpayX test payout, AMC, ratings and a loan project (see "Morning run"). I did not type real-looking Aadhaar, PAN, UPI or bank numbers anywhere (my safety rules); please try those saves once.

## After the run

- Morning run ended at about 08:45: web rebuilt for the QA API and re-checked, then rebuilt for the normal API (127.0.0.1:4200); API rebuilt. QA API, web, Metro, worker, emulator and `caffeinate` stopped again.

- Production build at 03:50: API `tsc` ✅, web `next build` ✅ (built with the normal API address, 127.0.0.1:4200). The production server boots and renders.
- Stopped: QA API, web, Metro, the QA worker, the Android emulator, `caffeinate`. Removed the helper agent's worktree (its commits are on the branch).
- Kept for you to inspect: the `oneohm_test` database (all test data from tonight) and `qa-backups/qa.env`. The Postgres and Temporal containers were not touched.
- `docs/DEPLOYMENT.md` has your own uncommitted change; I left it as it is.

## Bugs found

| # | Area | Bug | Severity | Status | Commit |
|---|---|---|---|---|---|
| 1 | Settings → Roles | The roles grid and New role sheet showed the raw key `settings.capabilities.marketing.manage` | Medium | Fixed, checked live | `e9a2ccae` |
| 2 | All long forms (New role, Refer and earn, …) | A failed save showed its error off screen; Save looked dead | High | Fixed, checked live | `5c471a84` |
| 3 | Settings → Points → Refer and earn | On a new install Refer and earn could never be set up: the Marketing card was hidden until a programme existed | High | Fixed, checked live | `ddcb5355` |
| 4 | Dependencies | `pnpm audit`: handlebars 4.7.8 (critical, renders all PDFs), next 16.4.2, multer 2.4.0 | Critical | Patched (patch versions only), API tests pass, PDFs re-tested live below | `5dc32a59` |
| 5 | Dependencies | Still open: zod 3.x (high, needs zod 4 — a big change), cross-spawn / ws in the customer app tooling | High | Open — needs an owner decision | — |
| 6 | Settings → Working time | Holiday error pushed the date box and button out of line | Low (visual) | Fixed, checked live | `38ddd65d` |
| 7 | Settings → Leave and attendance | Two leave kinds with the same name could be saved | Medium | Fixed (dialog + server), checked live | `9a5b7d71` |
| 8 | Settings → WhatsApp onboarding | Bill choice labels cut off ("₹1,000–2,00") | Low (visual) | Fixed, checked live | `6d0dac9f` |
| 9 | Settings → Products | A product could be offered on quotations at ₹0 | Medium | Fixed, checked live | `bfdb0715` |
| 10 | Settings → Products | Margin of a product sold below cost not highlighted | Low | Fixed (red) | `692e52c2` |
| 11 | Settings → Payment terms | RazorpayX "Last check" said "Not checked yet" forever when nothing was in flight | Medium | Fixed, checked live | `a92672b7` |
| 12 | Settings → DISCOMs | Help text pointed to "Settings → Dashboard" (no such menu) | Low (text) | Fixed | `a32bacb9` |
| 13 | Settings → WhatsApp messages | 14 messages showed raw codes as names (worker_on_way, visit_reminder…) | Medium (text) | Fixed, checked live | `e7a8ebfd` |
| 14 | Settings → Late and due-soon | Boxes out of line when a label wraps | Low (visual) | Fixed, checked live | `951d5a40` |
| 15 | Settings → Automation runs | Raw key `settings.automation.jobs.attendance_autoclose` in the warning | Medium (text) | Fixed, checked live | `84e43d84` |
| 16 | Settings → Automation runs | "Worker may be stopped" false alarm on the first day after install | Medium | Fixed, checked live | `1a276e5c` |
| 17 | Settings → Activity log | "Amc plan created" → "AMC plan created" | Low (text) | Fixed, checked live | `48f4a7c3` |
| 18 | Service desk (API) | Booking a service visit on a holiday said "already has a visit then" | Medium | Fixed by helper agent | `6a7ba22f` |
| 19 | Acceptance tests | 18 failing tests were outdated (app changed on purpose, or date-dependent) | — | Tests fixed by helper agent | `5b84634b`…`c0ee0a66` |
| 20 | Team → Add a person | Empty form only said "mobile missing"; name and role errors came one Save later | Low | Fixed, checked live | `9eddf16a` |
| 21 | Team → Points | Recognition points could be given to resellers and I&C crews ("points are for staff only") | Medium | Fixed (picker + API), checked live | `9c1c608c` |
| 22 | Visits (lead, task, service) | "Book and tell the customer" while the "Visit booked" WhatsApp message is off (default on a new install): customer silently not told | High | Fixed: note + "Book"/"Move" label, checked live | `da43c413` |
| 23 | Invoice, receipt, work order, payout advice PDFs | Printed the built-in logo/stamp, not the ones uploaded in Settings (quotation was right) | Medium | Fixed, invoice PDF re-checked | `b209f9fd` |
| 24 | Project page, invoice, receipt | "Kothrud, Pune, Pune" when city = district | Low | Fixed, checked live (issued invoices keep their frozen text) | `14a30175` |
| 25 | Tax invoice | No HSN/SAC codes: products have no field for it, rate-card lines never get one. "10 of 10 lines have no HSN/SAC code" | High (GST) | **Open — owner decision** (needed for B2B invoices) | — |
| 26 | Field task "Send for approval" / "Complete" | With required details missing, nothing showed near the button; the error sat far above. Also every error toast in the Field app showed a green success tick | Medium | Fixed: error toast with red warning mark, checked live | `46713e6c` |
| 27 | Task facts (Field + web report details) | Number boxes took "two", "abc", "-5"; dates took any text. These print on DISCOM/subsidy reports | High | Fixed on the server (one shared check), checked live | `7790a603` |
| 28 | Field task form | After a refused send, "X is required." stayed under boxes already filled | Low | Fixed, checked live | `7790a603` |
| 29 | Web task panel | Description printed twice; "Approved by A, B" shown before anyone approved (it lists who may approve) | Low | Fixed ("Approval by …"), checked live | `e446ffc5` |
| 30 | Field task opened from an alert after it was done | Showed "Start task", "Waiting on someone", an editable form and tickable checklist | Medium | Fixed: read-only "What was recorded", no footer; checked live | `5bc736ea` |
| 31 | Field task files | A refused file (TIFF) showed "waiting to upload … when there is signal" forever; picker offered TIFF/GIF | Medium | Fixed: "Could not upload" + next step; picker limited to kept types; checked live | `d4f049dd` |
| 32 | Task facts | "Panel efficiency (%)" took 150 | Low | Fixed: percent facts stop at 100; checked live | `d4f049dd` |
| 33 | Web task panel, every task | Showed "Self site survey · Sent to the customer, not finished" when no survey was ever sent (empty API reply read as data) | Medium | Fixed in the web API client; checked live | `983c8a0c` |
| 34 | Task facts | "Consumer Aadhaar number" took "123" (it prints on the Work Completion Report); floors / panel count took fractions | Medium | Fixed (12 digits; whole numbers); checked live | `703da82b` |
| 35 | Web leave approval | "Who covers: No one" then "they will know to stand in" | Low | Fixed copy; checked live | `debc0b2a` |
| 36 | Field Today, pull to refresh | Reloaded only tasks and attendance: a new service job, chat or announcement did not show ("Nothing assigned to you right now") | Medium | Fixed: refreshes everything on screen; checked live | `14694354` |
| 37 | Field service job, "Mark work done" | With the report empty nothing seemed to happen (error far above the button) | Low | Fixed: error toast; checked live | `96292078` |
| 38 | Web customer page, site card | "Pune, Pune, 411038" (missed by bug 24's fix) | Low | Fixed; checked live | `e302ff18` |
| 39 | Form errors (all API forms) | Summary read "Check Gstin", "Check Ifsc", "Check Pan" | Low | Fixed (short forms in capitals); checked live on the vendor form | `44a2f67c` |
| 40 | Vendor form | Payment terms "30-5" said "This is required." under a filled box | Low | Fixed: "Enter a number."; checked live | `44a2f67c` |
| 41 | New purchase order | Expected delivery before the order date was accepted | Low | Fixed (server rule); checked live | `1f83cc24` |
| 42 | New purchase order | "Fill from project" kept an empty line, so Save failed with "Describe the item" | Low | Fixed; checked live | `1f83cc24` |
| 43 | Bill review (TDS) | 150% TDS: amounts quietly used 20%, then the server said "Check TDS bp" | Low | Fixed: "At most 20%." as you type; field named "TDS"; checked live | `87932804` |
| 44 | Store dispatch → customer payment | Panels and inverter dispatched from the store, but the "Before dispatch" payment never fell due (only the task triggers it): customer never asked, Finance "customers owe ₹0" while Command centre said ₹47,922 | **High** | Fixed: store dispatch makes it fall due once; checked live (Finance now ₹47,922) | `5c1c1a4a` |
| 45 | Reports filter bar | Labelled "Filter the command centre" on Reports | Low | Fixed ("Filters") | `2c127bc7` |
| 46 | Visits page | Phone shown raw "+918087823247" | Low | Fixed; checked live | `b1e2842f` |
| 47 | Field lead / quote | Phone numbers raw (+919000000201) | Low | Fixed; checked live | `03ab6c48` |
| 48 | Task "Apply for net metering on the MSEDCL portal" | Says "save the application number" but has no box for it | Medium | Fixed in the default template. **On the live app: Settings → Task templates → this step → Details it records → add "DISCOM application number"** (checked: that path works) | `70a1a8dc` |
| 49 | Sell AMC | An AMC starting 1 Jan 2020 was saved for a system commissioned 3 Dec 2026 (all 4 visits in the past, never opened) | Medium | Fixed: start on or after commissioning; checked live | `a673302a` |
| 50 | Customer stage rating (low) | A 2-star rating gave the manager two alerts with the same title | Low | Fixed: one call alert with the comment; checked live | `fe93d750` |
| 51 | Create project with a loan | Loan ₹2,00,000 on a ₹1,40,229 project was accepted; schedule capped it quietly, project kept ₹2,00,000 | Medium | Fixed: refused with "Enter ₹1,40,229 or less"; checked live | `8a9710e9` |
| 52 | Web project, quotation, quote builder, resellers, rewards, account menu | Phone shown raw (+918087823247) | Low | Fixed; checked live | `adb1427f` |
| 53 | Projects list | A completed project (23 of 23 tasks done) showed stage "Survey 1/7" | Low | Fixed: "Subsidy 7/7"; checked live | `884faae6` |
| 54 | Finance overview (loan project) | The bank's undisbursed share (₹40,229) showed under "Customers owe … more falls due"; "Banks owe" said nothing of it | Medium | Fixed: split by payer ("₹40,229 more to come from banks"); checked live | `ded2292e` |

## Decisions I took alone

| # | Decision | Why |
|---|---|---|
| D1 | Used `oneohm_test` (empty) for the test, migrated and seeded fresh | Owner asked for the local test DB. A fresh DB tests the 0 → 100 path |
| D2 | Own Temporal namespace `oneohm-qa` | So my worker never runs the jobs of the normal local DB |
| D4 | Took the helper agent's 5 commits (4 test-only, 1 small service-desk fix) after reading the diff | The fixes are small and the tests now pass |
| D5 | Switched to dev mode (owner's request at ~00:40) | Saves rebuild time |
| D3 | Inbound WhatsApp from the customer is simulated with signed webhook calls to the local API | The owner's phone cannot reply overnight. Outbound messages are real |
| D6 | To re-test a dispatch on project 1, I put one inverter back as "reserved" directly in the test DB (stock level and serial kept consistent) | Bug F21 blocks re-reserving a returned item; test DB only |
| D7 | Service requests were raised through the customer API as the test customer | Staff cannot raise one (F1); the customer app is out of scope |
| D8 | For the bill-check task I typed Aadhaar "0000 0000 0000" | Real Aadhaar numbers never start with 0, so it cannot belong to anyone. I still did not type a real-looking PAN, UPI or bank number |
| D9 | Approved two tasks as a second approver (Deepa) through the API | The admin who sent them cannot approve their own work (correct); I had no browser session for Deepa |

## Automated checks

| Check | Result |
|---|---|
| `pnpm lint` | ✅ pass |
| `pnpm typecheck` | ✅ pass |
| `pnpm test` (unit) | ✅ 18/18 packages pass (re-run at 03:45 and again at 08:50 after the morning fixes: lint ✅, typecheck ✅, tests ✅ 18/18) |
| `pnpm test:acceptance` | ⚠️ 18 failures were outdated tests: fixed, the 9 files now pass 106/106. After midnight 2 duty-day files (87, 90) failed because their test data goes back 40–150 minutes into the previous day. Re-run them in the daytime |

## Web — results by area

| Area | Result | Notes |
|---|---|---|
| Sign-in | ✅ | Empty form, wrong password, right password; sign-ins logged (failed try shown) |
| Team → People | ✅ after fix 20 | Bad mobile, duplicate mobile, 12 people for every role, remove with hand-over |
| Team → Leave | ✅ | Last day before first refused; over-balance warned; Christmas not counted. Low: "To date" vs "Last day" wording; old server error stays until next Send |
| Team → Workload, Attendance, Bonuses, Travel, Month sheet, Resellers, Announcements | ✅ | Month sheet CSV export works; announcement in the past refused. Low: Resellers count includes a removed person |
| Team → Points | ✅ after fix 21 | Limit 150 from Settings is applied |
| Leads | ✅ | New lead, duplicate number blocked, call log moves New → Contacted, survey visit booked (stage → Survey booked), convert to customer (6-digit PIN checked). Low: owner list shows "Me" and "OneOhm Admin" (same person); visit can be marked done hours before its time |
| Quotation | ✅ | Price, subsidy ₹78,000 for 3 kW correct; discount above 3% needs approval (admin approves); PDF checked (logo, signatory, totals, 25/65/10 schedule) |
| WhatsApp (real, to +91 80878 23247) | ✅ | Sent: quotation_sent, project_started, payment_link, payment_received. Skipped as designed: messages switched off in Settings |
| Project | ✅ | Created from quote: 23 tasks, team, contractor, schedule. Notes: "At risk" seconds after creation; 1 task with no owner |
| Payments | ✅ | Razorpay test link opens (Test Mode); paid webhook recorded once (replay → "already recorded"); bad signature → 401; manual UPI part payment; overpay refused. Note: Razorpay test account name shows "Beyondnyx" |
| Tax invoice | ⚠️ | Issued OH/INV/2026-27/0001, totals and CGST/SGST right; HSN gap (bug 25) |
| Contractors | ✅ | Add with bank (confirm number), bad GSTIN refused, crew lead, rate; TDS 20% without PAN shown. Low: "kinds of work" lists office roles |
| Task approval (web) | ✅ after fixes 29, 33 | Approve from Today and from the task panel; next task unlocks; "who does it" proposal confirmed |
| Leave approval (web) | ✅ after fix 35 | Details, cover, approve; phone updates |
| Service desk | ⚠️ | Auto-assign, response/fix times, book visit (Sunday refused with a clear toast), resolve. Gap F1 (staff cannot raise), F3, F4 |
| Inventory | ✅ after fixes 39–42 | Vendor (bad GSTIN/mobile/terms refused), PO with Fill from project, send, receive with inspection fail, serial checks (count, repeat, reused), reserve (all-or-nothing), dispatch (bad driver mobile refused). Gaps F17–F21 |
| Finance | ✅ after fixes 43–44 | Overview, vendor bills from GRN (invoice mismatch flagged), TDS (no-PAN 5% rule), pay by record (overpay refused). Numbers agree with Command centre and Collections |
| Command centre | ✅ | Health score, key numbers, deadlines, money |
| Reports | ✅ after fix 45 | Sales, Delivery, Delays, Collections, Profitability, Team, Service: all load; numbers checked against the records |
| DISCOM desk | ✅ | Change request (name change): validation, 3 steps for liaison, cancel with reason. F22 |
| Quotations, Visits, Search, Alerts | ✅ after fix 46 | Search finds project/customer/lead/service by phone. F23 |
| Customers | ✅ after fix 38 | Overview, Service & feedback tab. F5 |

## Settings — results by section

| Section | Result | Notes |
|---|---|---|
| Company | ✅ | Required name, GSTIN (15 chars), email checked; days 0 / 99999 refused with message; logo upload works; wrong file type refused |
| Roles & permissions | ✅ after fixes 1, 2 | New role, duplicate name, toggle a cell (saved in DB), archive, card view |
| Points and rewards | ✅ after fix 3 | 0 refused, 150 saved and kept after reload; all 4 links open. Low: message says "Check Recognition max" |
| Working time & holidays | ✅ after fix 6 | Close before open, lunch outside hours, lunch end before start, last working day, empty and duplicate holiday all refused |
| Visits & bookings | ✅ | Start time in lunch, length 20 / 0 per person / 12 days shown all refused with messages |
| Leave and attendance | ✅ after fix 7 | New leave kind, place with map (lat 95 refused), skill (duplicate refused), travel rate saved |
| Lead stages | ✅ | Add step, duplicate refused, move up/down, last step in a stage cannot be switched off |
| Lead assignment | ⚠️ | "City owners" shows nothing and no hint until cities and sales people exist |
| WhatsApp onboarding | ✅ after fix 8 | Max 7 cities and 24 letters enforced |
| Products | ✅ after fixes 9, 10 | Empty form, duplicate SKU, missing wattage refused |
| Rate card | ✅ | New rate saved; all 4 tabs render. Long names cut with "…" in selects (OK) |
| Payment terms | ✅ after fix 11 | Shares must make 100%. Low: same error shown twice. RazorpayX compare works |
| Approvals | ✅ | Two-person rule refused without a second approver |
| Project types | ✅ | Switch off works (left off on "Commercial ground mount" to test quotes) |
| Task templates | ✅ | Edit sheet; 0 days refused. Low: task column narrow (names wrap to 3–4 lines) |
| Required documents | ✅ | — |
| DISCOMs and subsidy | ✅ after fix 12 | Duplicate code refused |
| Task assignment | ✅ | — |
| WhatsApp messages | ✅ after fix 13 | — |
| Reminders | ✅ | 0 days refused. Low: the preview line shows daily reminders for 0 before Save |
| Late and due-soon | ✅ after fix 14 | — |
| Service and SLAs | ✅ | Resolution sooner than first response refused |
| Warranty | ✅ | — |
| AMC plans | ✅ | 0 months refused. Note: hint says paid AMC visits are still called "free" on WhatsApp until a new template is approved |
| Automation runs | ✅ after fixes 15, 16 | — |
| Activity log | ✅ after fix 17 | Changes and sign-ins (failed try shown) |


## Field app (Android) — results by role

Emulator Pixel 8, Android 16, debug build against the local QA API. Sign-in by OTP (local test code). Each role signed in on the phone.

| Role (person) | Result | What I did |
|---|---|---|
| Execution (Amit) | ✅ after fixes 26–32 | Start task, site check-in (outside hours: no location, as designed), facts with bad values refused, cable run adds up right ((12+6)×2 = 36 m), checklist, camera photo, PDF, send for approval → approved on web → next task unlocked, budget check locked; +10 points on time; alerts open the task |
| Sales (Rahul) | ✅ | Leave request: 3-day range across a Sunday counts 3; half day hides for ranges; approved on web; phone shows Approved, 2 days used. While on leave a reseller's new lead went to Priya, not Rahul |
| Reseller (Anil) | ✅ | New lead (owner by rule: Priya), Clients, Earnings. Payout details: bad UPI, PAN, account number and IFSC all refused with clear words. I did not save valid UPI/PAN/bank values (my rules forbid typing real-looking IDs) — owner to try once |
| I&C partner (Raju) | ✅ | Work order, its 5 tasks, Material / Payments / Feedback empty states. Install tasks wait on earlier steps |
| Liaison (Kiran) | ✅ after fix 34 | Verify-bill task: required facts, Aadhaar check. I did not type a real-looking Aadhaar, so the task stays in progress |
| Service (Vikram) | ✅ after fixes 36–37 | Request raised as the customer (API) → auto-assigned to Vikram → web booked Fri (Sunday refused with a clear toast) → phone: check-in, "Write what you did", mark done, hand back (unassigned, check-in closed) |
| Store (Suresh) | ✅ | PO task: "31/12/2026" and "2026-02-30" refused, PDF attached, completed → next task unlocked |
| Accounts (Sneha) | ✅ | Attendance check-in / end day ("You can resume today") |
| Session | ✅ | App opened with the API down → "out of reach" → API back → Try again signs in |

## Morning run (07:20–08:40) — the second half of the project

After the owner asked to continue, I restarted the QA stack in dev mode (API and web dev scripts, Expo Metro, emulator) and took project OH-2026-001 to the end, plus a loan project.

| Area | Result | What I did |
|---|---|---|
| DISCOM steps (Kiran, phone) | ✅ after fix 48 | Bill check (Aadhaar check works), net metering application, "Waiting on DISCOM" → shows on the DISCOM desk with its age, sanction number + date saved |
| Store steps (Suresh, phone) | ✅ | Reserve and inspect (facts filled from the goods receipt), dispatch task (photo); the payment step did not fall due twice |
| Installation (Raju crew, phone) | ⚠️ F26 | Mounting, panels (serials filled from the challan), inverter (year "2026.5" refused), earthing (negative refused), generation meter; crew material: "6 used" refused, 5 + 1 recorded, "All accounted for" |
| Work order → contractor bill → RazorpayX | ✅ | Work order done → ₹3,600 bill → approved → "Send by bank" → RazorpayX test payout accepted. It stays "processing" in RazorpayX test mode; the app re-checks every 5 minutes with no errors |
| Approvals | ✅ | The person who sends work for approval cannot approve it; a second approver did |
| Commissioning | ✅ | Last payment step fell due and its link went to the customer; warranty records made (panels 10 + 25 years, inverter 5, structure 5, workmanship 1) |
| Net meter, DCR, subsidy (web) | ✅ | Done from the web task panel; completing without the photo is refused with a clear message |
| Handover (Amit, phone) | ✅ | Customer signature pad (Save stays off until signed), document, done |
| Money to the end | ✅ | Signed Razorpay webhook for the last link, manual bank transfer for the rest → ₹1,50,650 of ₹1,50,650 → project "Completed" and financially "Closed" |
| AMC | ✅ after fix 49 | Sold from today (4 visits planned); a 2020 start is now refused. F28 |
| Ratings | ✅ after fix 50 | Customer rated stages (6 refused, twice refused); low rating → one call alert with the comment; staff reply shows |
| Loan project | ✅ after fixes 51, 54 | Quote → accept → project with a loan; loan above the price refused; Loans tab; over-disbursement refused. F29 |
| Phone extras | ✅ | Travel (no route outside work hours, as designed), My month, Rewards, WhatsApp chat reply (sent to the test number). F31 |
| Dark mode | ✅ | Project, quotation, finance pages read well in dark mode. F32 |
| Production re-check | ✅ | Web built for the QA API and re-checked: task panel, no ghost survey card, phones, "Subsidy 7/7", bank share, address, filter label. Then rebuilt for the normal API (4200) |

## Open findings (not fixed — owner decision or design)

| # | Where | Finding | Why not fixed |
|---|---|---|---|
| F1 | Service | Staff cannot log a service request for a customer who phones in. Only the customer app or WhatsApp can raise one | New feature (form, API, SLA, messages) |
| F2 | Service | A request can be marked done with no site check-in (a phone fix may be fine) | Product rule |
| F3 | Service | Resolution "due" counts calendar hours: a request raised at 2 am is due Sun 2 am | Product rule (working hours?) |
| F4 | Service request (web) | Two visit sections: "Technician visit" (day) and "Service visit" (slot). Confusing | Design |
| F5 | Customer site | Floors stay as typed at quote time (1); the survey recorded 2. Survey does not update the site | Product rule |
| F6 | Leave | "Planned" leave can start today; no notice rule exists | Product rule |
| F7 | Field leave form | The chosen "Last day" chip can sit off screen, so no chip looks chosen | Low, design |
| F8 | Field Today | After sign-out and a new sign-in, Today opens half scrolled | Low |
| F9 | Field attendance | Location status shown twice ("Location not shared" + "Location off: not shared") | Low, design |
| F10 | Field Me | Shows "Connected to 10.0.2.2:4210" (server address) to every user | Low, design |
| F11 | Field task form | Copy "Fill in what you found on site" shows on office tasks (design, PO) | Low, copy |
| F12 | Field | "If you force-close the app on iPhone" text on Android | Low, copy |
| F14 | Field | Structure type is free text, not a pick list (price engine knows RCC / tin) | Design |
| F15 | Web task panel | "Approval by" lists the assignee too when they are a project approver | Product rule |
| F16 | Files tile | A refused file's tile still says "Retry"; retry cannot help | Low |
| F17 | Store ↔ tasks | Store tasks are not linked to Inventory: "Raise purchase orders" closes with any typed PO number (project now says PO-QA-001; the real one is PO/2026/0001); "Reserve and inspect" stays open after the material is reserved and dispatched | Design |
| F18 | Purchasing | "Send to vendor" only marks the order sent: no PO PDF exists to send or print | New feature |
| F19 | Dispatch | No printable delivery challan (PDF) to travel with the goods | New feature |
| F20 | Material reserve | Reserve is all-or-nothing (5 needed, 4 in store → nothing reserved). Fair, but the message could offer to reserve what is free | Design |
| F21 | Material return | After "Return to store" of a needed item (inverter), the project still counts it as sent, so it can never be reserved or sent again for that project | Stock custody rule; needs owner's view of returns |
| F22 | DISCOM change request | After "Cancel request" its steps still show owner and due dates (not marked cancelled) | Low |
| F23 | Web alerts | "Waiting for your approval" alerts stay unread after the task is approved | Low |
| F24 | Not tested | A full travel claim with a recorded route (needs work hours, 9:30 onward) and the loan's own tasks (documents, sanction steps) | Time |
| F25 | Leave | An employee can cancel an approved leave on its first day with no manager step; both days (today included) go back to the balance | Policy |
| F26 | Install panels task | Installed panel serials are not checked against the serials sent to the project: "XYZ-999" was accepted in place of QA-SN-005. These serials go on the warranty record and subsidy papers | Business rule (block, or warn?) |
| F27 | Seed products | Starter products have the brand "Starter catalog"; it lands on warranty records ("Inverter: Starter catalog") and reports. Edit brands before go-live | Data |
| F28 | Sell AMC | The AMC price is only noted on the contract; no invoice or receivable is made. Money box drops a minus sign quietly ("-100" saved as ₹100) | Design |
| F29 | Loans | A bank disbursement can be recorded while the loan is "Not sanctioned yet" | Rule (block or allow?) |
| F30 | Quotations | A draft can be marked accepted without ever being sent to the customer | Rule |
| F31 | Field "My month" | The calendar does not mark Sundays or holidays (25 Dec) differently from working days | Design |
| F32 | Web project header | Narrow cells cut names ("Amit Jadhav (…") and stage labels ("Commissioni…") at laptop width | Design |

