# Deploying OneOhm on Oracle Cloud

OneOhm runs as one Docker Compose stack on a single VM:

- Caddy for HTTPS.
- The web app, the API and the worker.
- PostgreSQL 17, RustFS object storage and the Temporal server.

These are the same images used in development.

```
Internet ─▶ Caddy :443 ─┬─ /api/* ─▶ api:4200 ─┬─ postgres:5432
                        └─ /*     ─▶ web:3200  ├─ object-store:9000
                                    worker ─────┴─ temporal:7233
```

Only Caddy publishes ports (80 and 443). Everything else stays on the private Docker network.

## 1. Create the VM

1. In the OCI console, go to **Compute → Instances → Create instance**.
2. Pick the image and shape:
   - Image: **Ubuntu 24.04**.
   - Shape: **Ampere A1 (arm64)**, **2 OCPU / 12 GB**. This is the Always Free allowance (1,500 OCPU hours and 9,000 GB hours a month, the same on Pay As You Go). A bigger shape is billed for the extra. Every image in the stack is multi-arch.
   - Create it in the tenancy's **home region**. Always Free resources outside the home region are billed.
3. Boot volume: 100 GB or more. Add your SSH public key.
4. Open the ports in the VCN. Under **Networking → Virtual cloud networks → (your VCN) → Security lists → Default**, add these ingress rules:
   - TCP 80 from `0.0.0.0/0`
   - TCP 443 from `0.0.0.0/0`
5. Reserve a **public IP** for the instance.
6. Point your domain's DNS **A record** (for example `app.oneohm.in`) at that IP.

## 2. Prepare the server

Oracle's Ubuntu images ship iptables rules that reject new connections, so open 80 and 443 on the VM too:

```bash
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
sudo netfilter-persistent save
```

Install Docker Engine and the Compose plugin:

```bash
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker "$USER" && newgrp docker
```

## 3. Configure

```bash
sudo mkdir -p /opt/oneohm && sudo chown "$USER" /opt/oneohm
git clone https://github.com/tejas96/OneOhm-Official.git /opt/oneohm/app
cp /opt/oneohm/app/infrastructure/docker/production.env.example /opt/oneohm/.env
chmod 600 /opt/oneohm/.env
```

Fill in `/opt/oneohm/.env`:

- `ONEOHM_DOMAIN`.
- Strong passwords. Generate them with `openssl rand -base64 32`.
- `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` for the first Super Admin.
- The MSG91 and WhatsApp keys.
- `FILE_LINK_SECRET` and `PAY_LINK_SECRET`: two different random values (`openssl rand -base64 32`).
  The API and the worker both refuse to start in production with the default file secret or
  without a pay-link secret of its own. Pay links already sent (signed with the file secret)
  keep opening until they expire.
- `API_PUBLIC_URL`: the stable `https://` domain. The API refuses to start in production
  with `http`, `localhost`, `trycloudflare.com` or `loca.lt`, because every link sent to a
  customer carries this address for good.
- `MSG91_PASSWORD_RESET_TEMPLATE_ID`: the MSG91 (DLT) template for the code people get
  when they set or reset their website password. Required with `OTP_PROVIDER=msg91`.
- `STAFF_INVITES`: `off` (default) or `on`. `on` sends new team members the `staff_welcome`
  WhatsApp invite. Keep it `off` until Meta approves that template.
- `FIELD_APP_URL`: the field-app address resellers and partners get in their invite (staff
  get the website). With `STAFF_INVITES=on` the API refuses to start in production unless it
  is a stable `https://` address.

Use fresh keys for production. Do not reuse the test keys that were shared during development.

## 4. Start

```bash
cd /opt/oneohm/app
docker compose -f infrastructure/docker/compose.production.yaml --env-file /opt/oneohm/.env up -d --build
```

The first build takes about 10–15 minutes on Ampere. On start:

1. `migrate` applies the database migrations and the seed, then exits. The seed covers roles, the company profile and the first Super Admin.
2. `temporal-schema` and `temporal-namespace` prepare Temporal, then exit.
3. Caddy obtains the TLS certificate.

Then open `https://<your domain>` and sign in.

To update after new commits:

```bash
cd /opt/oneohm/app && git pull
docker compose -f infrastructure/docker/compose.production.yaml --env-file /opt/oneohm/.env up -d --build
```

## 4b. CI/CD: automatic deploys (live setup)

Production runs on `oneohm-prod-01` (Oracle, Mumbai, `130.210.29.172`) at
`https://app.solaroneohm.in`. Every push to `main` deploys by itself through
`.github/workflows/deploy.yml`:

1. **check**: `pnpm check` (lint, file size, typecheck, tests). Also runs on every pull request.
2. **build**: native arm64 runner builds `migrate`, `api`, `worker` and `web`, and pushes them to
   GHCR as `ghcr.io/tejas96/oneohm-<target>:<commit sha>`. The VM never builds.
3. **deploy** (GitHub environment `production`): copies `infrastructure/docker` and
   `infrastructure/scripts` to `/opt/oneohm/releases/<sha>` and runs
   `infrastructure/scripts/deploy.sh`, which backs up PostgreSQL, pulls the images, starts them
   (migrations first), checks health and **rolls back to the previous release on failure**.

Server layout (user `deploy`, member of `docker`):

| Path | What |
|---|---|
| `/opt/oneohm/.env` | All secrets (chmod 600). Edit here, then re-run the last deploy. |
| `/opt/oneohm/releases/<sha>` | Last five releases. `current` links to the live one; `current-tag` holds its sha. |
| `/opt/oneohm/backups` | Database dumps taken before each deploy. |
| `/opt/oneohm/deploys.log` | One line per successful deploy. |

GitHub `production` environment secrets: `DEPLOY_HOST`, `DEPLOY_SSH_KEY` (key that only logs in
as `deploy`), `DEPLOY_KNOWN_HOSTS`.

- **Roll back**: Actions → CI / Deploy → Run workflow → enter an older commit sha. Database
  migrations are not undone; restore from `/opt/oneohm/backups` if data must go back.
  Going back to a release from before Aadhaar facts were sealed (migration 0119): that release prints
  only the last four digits on the Work Completion Report. Deploy the newer release again to print the
  full number; it also seals any number typed in between.
- **Change a setting**: edit `/opt/oneohm/.env`, then Run workflow with the current sha (or on
  the VM: `cd /opt/oneohm/current && bash scripts/deploy.sh $(cat /opt/oneohm/current-tag)`).
- **Logs**: `docker compose -f /opt/oneohm/current/docker/compose.production.yaml --env-file /opt/oneohm/.env logs -f api`

## 4c. Backups (live setup)

Every night at 02:00 IST the systemd timer `oneohm-backup.timer` runs
`/opt/oneohm/current/scripts/backup-nightly.sh` as `deploy`:

1. PostgreSQL dumps (`oneohm`, `temporal`, `temporal_visibility`) into `/opt/oneohm/backups`
   (14 daily, 8 weekly; also taken before every deploy).
2. Uploaded files mirrored from RustFS to plain files in `/opt/oneohm/backups/files`.
3. Both copied to OCI Object Storage bucket **`oneohm-backups`** (compartment `oneohm-prod`):
   `db/daily/`, `db/weekly/` (mirror the local rotation) and `files/` (never deleted).
   The VM uses instance-principal auth: no keys are stored on it. Dynamic group
   `oneohm-prod-server` + policy `oneohm-prod-server-backups` allow only this bucket and the
   `oneohm_backup` metric.
4. Posts metric `oneohm_backup/backup_success` (1 or 0). Alarm `oneohm-backup-missing` emails
   topic `oneohm-alerts` when it is 0, or missing for about 25 hours. Rule 1 is
   `backup_success[1d]{host = "oneohm-prod-01"}.absent(3d)` with a 60-minute trigger delay.
   The `[1d]` interval sets the wait; `absent(3d)` only sets how long Oracle keeps watching.
   (`[1h]...absent(26h)` was wrong: it fired 1 hour after every good backup.)

The unit files are in `infrastructure/systemd/` (install with `sudo cp` + `systemctl enable --now oneohm-backup.timer`).

- **Restore test** (touches nothing live): `sudo -u deploy bash /opt/oneohm/current/scripts/restore-test.sh`
- **Run a backup now**: `sudo systemctl start oneohm-backup.service`; log: `journalctl -u oneohm-backup -n 80`
- **Real restore**: download a dump with `OCI_CLI_AUTH=instance_principal oci os object get -bn oneohm-backups --name db/daily/<file> --file /tmp/x.dump`,
  stop `api` and `worker`, then `pg_restore --clean --if-exists -d oneohm` inside the postgres container.

## 4d. Monitoring and alerts (live setup)

Every 5 minutes `oneohm-health.timer` runs `/opt/oneohm/current/scripts/health-report.sh`, which
posts to OCI Monitoring namespace `oneohm_health`: `site_up` (public HTTPS health check),
`disk_used_pct`, `mem_used_pct`, `tls_days_left` and `services_down`.

OCI alarms (compartment `oneohm-prod`) email topic **`oneohm-alerts`** (subscriber
`app.oneohm@gmail.com`) and repeat every 4 hours while firing:

| Alarm | Fires when |
|---|---|
| `oneohm-site-down` (critical) | `site_up` < 1 for 10 min |
| `oneohm-server-silent` (critical) | no health report for 15 min (VM down) |
| `oneohm-service-down` (critical) | any of the 7 containers not running for 10 min |
| `oneohm-backup-missing` (critical) | nightly backup failed, or no success for about 25 h |
| `oneohm-disk-high` (warning) | disk > 80% for 15 min |
| `oneohm-memory-high` (warning) | memory > 90% for 30 min |
| `oneohm-tls-expiring` (warning) | certificate expires in < 14 days |

Money: budget `oneohm-monthly-100` emails on the first ₹1 of real spend.
The VM may only post metrics; it cannot change alarms (that was a one-time setup policy, deleted).

### Upgrade notes

- **People lifecycle (November 2026):** migrations `0068_reseller_payout_details` (a new
  table for reseller bank and UPI details) and `0069_user_left_on` (a nullable `left_on`
  date on users) run on their own at start. Before the update, add
  `MSG91_PASSWORD_RESET_TEMPLATE_ID`, `STAFF_INVITES=off` and `FIELD_APP_URL` to the `.env`.

- **Live review fixes (November 2026):** before this update, add `PAY_LINK_SECRET` (its own
  random value, not `FILE_LINK_SECRET`) to the production `.env`, or the API and the worker
  will not start. The same release also refuses to start in production with the default
  `FILE_LINK_SECRET`, with a temporary or `http` `API_PUBLIC_URL`, and (API) with
  `WHATSAPP_DELIVERY=live` but no `WHATSAPP_APP_SECRET`.

- **Papers per home (November 2026):** migrations `0071_papers_per_home` and
  `0072_wa_messages_document_index` build indexes on `documents` and `wa_messages` and fill
  `documents.property_id` from each paper's project, each in one transaction that holds
  those tables' write locks until it ends. Deploy off-peak (evening or Sunday), when few
  people upload papers or send WhatsApp messages.

- **WhatsApp redesign release (migrations 0073 to 0086):** fourteen migrations run on their own at start, in file order, in one go; deploy
  **off-peak** (evening or Sunday). Most only add tables, columns, indexes and inactive template rows (fast, no long locks). Watch these:
  `0073_customer_actions` creates the customer-actions table, copies every paper request into it and sets `documents.checked_at` on all existing
  papers (one `UPDATE` on the documents table, which holds its write lock until it ends); `0076_files_ask_at` fills
  `wa_conversations.files_ask_at` from each chat's memory; `0080_visits` creates the visits table and turns every booked service day ahead
  into a confirmed visit; `0084_self_survey` adds the milestone credits; `0085_care_upi_reopen` adds a unique index on
  `customer_actions.payload->>'once'` (it fails if two live rows share a key, which only the redesign code writes); `0086_handover_ask_link` adds `customer_handovers.action_id` (nullable, so ticking a task closes its ask). `0075` adds
  the bill paper's age limit (90 days) and a reminders-paused column on instalments; `0079` adds the templates' "quick replies approved" flag (off). Take a database backup first (section 6);
  the migrations cannot be rolled back, so restore the backup to go back.

  Order after the containers are up:
  1. Start the API and worker (`up -d --build`); check `GET /v1/health` and that the worker registers its schedules.
  2. Forms: `pnpm --filter @oneohm/api forms:publish` prints what it would create and calls Meta only with `--yes`. Run it with `--yes`
     once, copy each printed flow id into **Settings → WhatsApp messages → Forms** (`send_paper`, `paid_another_way`, `self_survey`,
     `report_problem`, `refer_friend`, `share_upi`). Test each form on a real phone (the Flow JSON is checked by Meta only when published).
  3. Templates: submit them to Meta (checklist in [whatsapp-templates.md](whatsapp-templates.md)); the migrations add every template **off**.
     Turn them on only after all three languages are approved, in this order: (a) the older utility messages with their quick-reply
     versions (`quotation_sent`, `payment_*`, `stage_rating_request`, step messages), (b) the visit and journey messages (`visit_*`,
     `inspection_presence`, `signature_*`, `site_ready_*`, `installation_check`, `handover_pack`, subsidy, loan, layout), (c) the care
     messages (`problem_fixed_check`, `reward_upi_ask`), (d) the **marketing** ones last (`self_survey_*`, `amc_renewal_offer`), because
     they cost per message. Each switch is Settings → WhatsApp messages → the template → on (with its quick-reply switch in the same dialog).
  4. SMS (section 5c) for customers not on WhatsApp: register the six SMS texts in whatsapp-templates.md (a paper, a rating, a pay link, the fixed check, a shared paper, a visit reminder), then set `SMS_DELIVERY=msg91`.
  5. Smoke test with your own number: "hi" as a stranger (onboarding), then as a customer (Home), a problem, a payment reminder.

## 5. WhatsApp

### Templates

Business-initiated WhatsApp messages need templates approved in **WhatsApp Manager**. The
full list (56 templates: 53 *Utility* (`referral_reward` is a transactional reward notice, so
Utility) and 3 *Marketing*: `self_survey_offer`, `self_survey_reminder`,
`amc_renewal_offer`), each submitted in English, Marathi and Hindi, with each body, field order and
sample values, is in [whatsapp-templates.md](whatsapp-templates.md) (summary table first). The names
match the app's keys, so no change in **Settings → WhatsApp messages** is needed. Marketing ones
cost more per message and are never sent to a customer who said STOP or is not on WhatsApp.

- With the access token in place, the templates can be registered through the Graph API
  (`POST /<WHATSAPP_BUSINESS_ACCOUNT_ID>/message_templates`, `parameter_format: POSITIONAL`).
- Migration `0057` updates the app's wording to the approved text (rows an owner already
  changed are kept) and adds `chat_follow_up`.
- **People lifecycle (November 2026):** submit the 2 new templates, `staff_welcome` (staff)
  and `contact_changed` (customer). Turn `STAFF_INVITES=on` only after Meta approves
  `staff_welcome`; until then admins use **Copy invite text** on the person's row and paste
  it themselves. `contact_changed` goes out like any other customer message once approved.

Until `WHATSAPP_DELIVERY=live`, messages are recorded in the outbox as "not sent (log mode)",
so nothing reaches customers by accident. Once the templates are approved:

```bash
docker compose -f infrastructure/docker/compose.production.yaml --env-file /opt/oneohm/.env up -d worker
```

Never set `WHATSAPP_TEST_NUMBERS` in production: it only lets listed numbers receive
messages, and the worker refuses to start in production with it set.

### Webhook (customer messages and delivery ticks)

1. In Meta's app settings, set the webhook to `https://<domain>/api/v1/webhooks/whatsapp`,
   use `WHATSAPP_WEBHOOK_VERIFY_TOKEN` as the verify token, and subscribe to `messages`.
2. Put the app secret in `WHATSAPP_APP_SECRET`: every post is then checked against Meta's
   signature, and unsigned posts are refused with 401 even on the key path. The API will
   not start in production with `WHATSAPP_DELIVERY=live` and no app secret.
3. **Testing only.** In production with `WHATSAPP_DELIVERY=live` the API needs
   `WHATSAPP_APP_SECRET` (step 2) and will not start without it. For a test setup without
   the app secret (no Meta console access), set a long random
   `WHATSAPP_WEBHOOK_PATH_KEY` and point the webhook at
   `https://<domain>/api/v1/webhooks/whatsapp/<key>`. It can be set with the access token:
   `POST /<WHATSAPP_BUSINESS_ACCOUNT_ID>/subscribed_apps` with `override_callback_uri` and
   `verify_token`. This is weaker (anyone with the link could post), so add the app secret
   as soon as you have it; the secret then always wins.

### Where chats live

- Staff answer chats in **Today → Chats** (web), on the **customer** and **lead** pages,
  and in the field app (Today card, Me → WhatsApp chats). A small card on the project page
  and an item on the command centre show customers waiting.
- Each chat has an owner: the newest project's manager, else the lead's owner; a stranger
  goes to sales. An owner on approved leave is covered by their backup.
- Reminders: 30 minutes and 2 hours of working time (9:30 am to 6:30 pm). The night
  auto-reply can be turned off in **Settings → Reminders**.
- Customers write to the business number; set `WHATSAPP_BUSINESS_NUMBER` to fix it,
  otherwise it is read from Meta.

## 5a. Razorpay payment links

1. In the Razorpay dashboard, create API keys and a webhook:
   - **URL:** `https://<domain>/api/v1/webhooks/razorpay`.
   - **Secret:** a value you choose.
   - **Events:** `payment_link.paid`, `payment_link.partially_paid`, `payment_link.expired`, `payment_link.cancelled`, `settlement.processed`.
2. Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET`, then `RAZORPAY_MODE=live`, and restart the API.
3. Test once with Razorpay test keys before using live keys.

## 5c. SMS for customers not on WhatsApp

WhatsApp is the main channel. A customer can be set to **SMS** or **In person** on their
customer page (How we reach them). When WhatsApp rejects a number as "not on WhatsApp"
(error 131026), OneOhm switches that customer to SMS by itself and sends the same news by SMS.
**In person** sends nothing: the update appears under *Customers → to share in person*.

1. In MSG91, register a DLT transactional template with one variable, for example
   `OneOhm: ##message##`, and create a flow for it.
2. Set `SMS_DELIVERY=msg91` and `MSG91_SMS_TEMPLATE_ID` (the flow ID); `MSG91_AUTH_KEY`
   is the same key used for sign-in codes. Restart the worker.
3. SMS text is English for now for the app's own news; the six texts for customers not on WhatsApp (a paper, a rating, a pay link, the fixed check, a shared paper, a visit reminder) are
   written in English, Marathi and Hindi (see whatsapp-templates.md, "SMS texts"); Marathi and Hindi SMS need a Unicode DLT template.
4. In **Send to customer** the sheet says which path a customer takes (SMS text, SMS pay link or in person); an SMS customer's pin, signature,
   visit pick and confirmations become tasks on **Customers → to share in person**.

## 5d. RazorpayX payouts to vendors and crews

Approved bills (vendor bills, and contractor work-order, retention and advance bills) can be
sent straight to the payee's bank: Finance → Payables → Pay → Send by bank. A bill can be
paid in parts. It is marked paid only when RazorpayX reports the money processed, with its
UTR. Full design: `docs/specs/2026-11-05-razorpayx-payouts.md`.

**Modes (`RAZORPAYX_MODE`)**
- `off`: no bank transfers. Bills are recorded by hand.
- `sandbox`: practice inside OneOhm. Nothing calls Razorpay. Each transfer has
  Mark paid / Fail / Came back buttons that run the real webhook code.
- `live`: calls RazorpayX. With `rzp_test_` keys and the test account number this is
  Razorpay's test mode (no real money). With live keys it moves real money.

**Go-live checklist**
1. Database: run `pnpm --filter @oneohm/database db:migrate` on the server. Migrations
   0087–0090 add payout safety, part payments (old paid bills become one payment each),
   ask-to-send, the bank-change hold and the payee message switch. They only add.
2. RazorpayX account: Razorpay dashboard → More → Banking+ → Get started. Finish KYC.
   Until then `x.razorpay.com` says "Access denied".
3. Money in: top up the RazorpayX balance (check the minimum balance on your plan). Fees and
   GST come out of this balance too. Low balance makes a transfer fail with a clear message.
4. Account number: RazorpayX → My Account & Settings → Banking → Customer Identifier.
   Test and live numbers differ.
5. Keys: Razorpay dashboard → Account & Settings → API keys. Payouts use the same
   `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` as payment links.
6. Allow-list the server (live mode only; test mode is not affected). In live mode RazorpayX
   refuses every payout call (contacts, fund accounts, payouts, fetch) from a server IP that
   is not on the account's list. An Owner or Admin adds it in RazorpayX → Settings →
   Developer Controls → Allowlist IPs (an OTP is needed; up to 20 IPs). Find the server's
   public IP with `curl -s https://api.ipify.org` on the server, or read it in OneOhm under
   Settings → Payments → Bank transfers ("Server IP for RazorpayX allow-list"). If the server's
   IP changes (new host, no fixed address), add the new one. Until it is added, a transfer is
   refused with "RazorpayX blocked this server … Nothing was sent" and the setup check shows
   the Check mark "RazorpayX allow-list".
7. Webhook: RazorpayX → Settings → Developer Controls → Setup Webhooks. URL
   `<API_PUBLIC_URL>/v1/webhooks/razorpay`. Tick `payout.processed`, `payout.reversed`,
   `payout.updated`, `payout.rejected`, `payout.queued`, `payout.pending`,
   `payout.initiated`. There is no `payout.failed` event: failures arrive as
   `payout.updated` or `payout.rejected`. Type a secret and use the same value in `.env`.
   Saving asks for an SMS code (2-step check). In **test mode** the code is `754081`.
8. `.env` on the server:
   ```
   RAZORPAYX_MODE=live
   RAZORPAYX_ACCOUNT_NUMBER=<customer identifier>
   RAZORPAYX_WEBHOOK_SECRET=<webhook secret>
   ```
   The API refuses to start in live mode without the account number, keys or a webhook
   secret. Restart the API.
9. Check: Settings → Payments → Bank transfers. Every line should say Good. "Last update
   received from RazorpayX" turns Good after the first webhook arrives.
10. Owner settings: Settings → Payments → fee per payout (from your plan, optional).
   Settings → Approvals → two people needed above ₹X (optional).
11. Payee message: submit the `vendor_paid` template to Meta (text in
    `docs/whatsapp-templates.md`). After Meta approves it, switch it on in Settings →
    Messages. Until then bills say "Payee not told".
12. Rehearse first with test keys (`rzp_test_…`, test account number, "+ Add test balance"
    on the RazorpayX home page). Test payouts stay "Processing" until you open the payout in
    RazorpayX and press **Change Status** (test mode only): Processed, Reversed after
    processed, or Reversed from processing (a failure). Each change sends a real signed
    webhook. Checked on 5 Nov 2026: low balance, part payment, processed, came back after
    processed, failure before credit, contractor payee, ledger balanced.
13. Then one real ₹1 transfer to your own account. Check: bill paid with UTR, fee booked,
    alert received.

**Turn it off fast**: set `RAZORPAYX_MODE=off` and restart. Open transfers keep being
checked only in `live`; finish them in the RazorpayX dashboard.

**Where problems show**: every failure, return, stuck transfer (30 min IMPS, 4 h NEFT),
paid-twice case and lost connection to RazorpayX becomes an alert that opens the bill,
plus a line on the bill and in Settings → Payments.

## 5b. Push notifications

1. Create the Expo project for each app (`eas init`).
2. Put the project ID in `EAS_PROJECT_ID` for the app builds.
3. Upload the Firebase service-account JSON with `eas credentials` (Android, FCM V1).
4. Add `google-services.json` through `GOOGLE_SERVICES_JSON`.
5. After the first builds, set `PUSH_DELIVERY=live` and restart the worker.

## 5e. Website enquiry form

The company website can send its enquiry form straight into OneOhm. Each enquiry becomes a
lead with the source "Website". It gets an owner by the rule in Settings → Assignment → New
leads (city owners first, then least busy or round robin). Someone on leave is never picked;
when everyone is away, the lead goes to the admin and every lead manager is alerted. That
owner gets an alert, and the follow-up is set for today. If an open lead
already has the same mobile number, OneOhm adds a note to that lead instead of making a
second one. No sign-in is needed.

```bash
curl -X POST https://<domain>/api/v1/public/leads \
  -H 'content-type: application/json' \
  -d '{"name":"Sunil Jadhav","phone":"9876543210","city":"Sangli",
       "message":"Need a quote for 3 kW","sourcePage":"/rooftop-solar"}'
# 202 {"received":true}
```

- Fields:
  - `name` (2–80 characters), required.
  - `phone`: a 10-digit Indian mobile, `+91` optional. Required.
  - `city`, required.
  - `message` (up to 1000 characters) and `sourcePage`: optional. `sourcePage` becomes the lead's landing page.
  - `utmSource`, `utmMedium`, `utmCampaign` and `campaignCode` (up to 100 characters each): optional. Send what the website read from the address (for example `?utm_source=google&utm_campaign=summer`, or an ad code such as `DIWALI26`). They are kept on the lead as its first-touch source; `campaignCode` is stored uppercase and shows in the "By campaign" report.
  - `website`: put this in a hidden field that people cannot see. Bots fill it in, and a filled one is quietly ignored.
- Rate limit: 5 enquiries per address every 10 minutes (`WEBSITE_ENQUIRIES_PER_10_MIN`; keep 5
  in production), and 3 per phone number a day. Over
  the limit, the answer is `429` with a polite message. The production compose file already
  sets `TRUST_PROXY=true`, so the limit counts each visitor's own address.
- Mistakes come back as `400` with `fieldErrors` per field.
- To post from the browser, add the website's origin to `CORS_ALLOWED_ORIGINS`, for example
  `https://www.oneohm.in`. A server-side form handler needs nothing extra.
- Every enquiry is also kept, as it arrived, in the `website_enquiries` table (name, phone, city, message, `sourcePage`, address and outcome). The UTM fields and `campaignCode` are held on the lead itself, not in that table.


## 5f. Marketing (Meta and Google ads)

Marketing runs each business's own Meta and Google ad accounts; they pay Meta and Google
directly and OneOhm never holds ad money. Set the keys in Part A of
[LIVE-TEST-MARKETING.md](LIVE-TEST-MARKETING.md), then:

- `MARKETING_SECRET_KEY` is required in production once a Meta or Google key is set: it
  encrypts the tokens in the database. Keep it safe; changing it means connecting again.
- `MARKETING_MODE=sandbox` is refused in production.
- Meta webhook: `https://<domain>/api/v1/webhooks/meta` (Page: leadgen, messages,
  messaging_postbacks, messaging_referrals, feed; Instagram: messages, comments), signed with
  `META_APP_SECRET` (or `WHATSAPP_APP_SECRET` when it is the same app).
- Google lead forms post to `https://<domain>/api/v1/webhooks/google-leads`; OneOhm sets this
  and its secret key itself when it makes a lead form.
- OAuth redirects: `<API_PUBLIC_URL>/v1/marketing/connect/meta/callback` and
  `/v1/marketing/connect/google/callback`.
- Landing pages and campaign photos are public at `<API_PUBLIC_URL>/v1/go/<code>` and
  `/v1/m/<id>`: Meta and Google fetch the photos from there.

## 6. Backups

Add a daily cron entry (`crontab -e`):

```
17 2 * * * cd /opt/oneohm/app && infrastructure/scripts/backup-postgres.sh >> /opt/oneohm/backup.log 2>&1
```

Copy `/opt/oneohm/backups` off the VM, for example to an OCI Object Storage bucket with `oci os object bulk-upload`. Also turn on scheduled **block volume backups** for the boot volume in the OCI console.

## 7. Operations

- Logs: `docker compose -f infrastructure/docker/compose.production.yaml logs -f api worker`
- Status: `docker compose -f infrastructure/docker/compose.production.yaml ps`
- The Temporal UI is not exposed publicly. When needed, run it temporarily and reach it over an SSH tunnel.

## 8. Release checks

Release happens only when the PRD section 13 acceptance criteria pass end to end. Run the
acceptance suite on a development machine (not on the server), from the repo root:

```bash
pnpm infra:up          # PostgreSQL and RustFS; Temporal is not needed
pnpm install
pnpm test:acceptance
```

What it does:

1. Builds the API and the packages it uses.
2. Drops and recreates the database `oneohm_acceptance` on the PostgreSQL server named in
   `.env` (`DATABASE_URL`: same host, user and password). It never touches any other
   database.
3. Applies the migrations and the day-one seed.
4. Starts a separate API on port 4300 from `apps/api/dist`, with `.env` plus test-safe
   settings: WhatsApp and SMS in log mode, local sign-in codes, Razorpay and RazorpayX in
   sandbox with known webhook secrets, no real gateway keys, and uploads in their own
   `oneohm-acceptance` bucket. The dev API on 4200 and the worker are left alone.
5. Runs one scenario per PRD row (`apps/api/test/acceptance/scenarios`) through the real
   HTTP API, signed in as the right people: admin and staff by password, field staff,
   crews, resellers and customers by sign-in code. Every record it makes carries "(test)".
6. Stops the API and prints a pass/fail table with one line per row. The command exits
   with 0 only when every automated row passes.

It needs Node 22.12 or later, pnpm, PostgreSQL and RustFS from `pnpm infra:up`, Chrome or
Chromium at `CHROMIUM_PATH` (for the PDFs), and port 4300 free. A full run takes about
two minutes.

Useful options:

- `pnpm test:acceptance 05-discom`: run one row.
- `--skip-build`: use the current `dist` folders.
- `--keep`, then `--reuse`: leave the API on 4300 running and rerun scenarios against it
  while writing them. `--stop` stops it.

Two parts are checked another way:

- **UX** is manual. Before release, run
  [UX-ACCEPTANCE-CHECKLIST.md](UX-ACCEPTANCE-CHECKLIST.md) with real OneOhm staff and
  keep the filled-in sheet.
- **Upload retry** belongs to the field app. Its unit tests
  (`apps/field/src/features/uploads/queue-logic.test.ts`) run with `pnpm test`.

The suite is not part of `pnpm check`, because it needs the database and a running API.
