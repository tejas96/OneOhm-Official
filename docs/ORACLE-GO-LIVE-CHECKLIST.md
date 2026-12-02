# Oracle go-live checklist (open items)

Production: `oneohm-prod-01` (Oracle Mumbai, 130.210.29.172) at https://app.solaroneohm.in.
Secrets live only in `/opt/oneohm/.env` on the VM. After editing it, re-run the last deploy
(Actions → CI / Deploy → Run workflow) or on the VM:
`cd /opt/oneohm/current && bash scripts/deploy.sh $(cat /opt/oneohm/current-tag)`.

Tick each item when done. Items marked **switch day** wait for the Fly → Oracle move.

## Accounts and access
- [ ] Confirm the OCI Notifications email in the `app.oneohm@gmail.com` inbox ("Confirm subscription"). Without it no alert email arrives. Then send a test alert.
- [ ] Sign in at https://app.solaroneohm.in as `app.oneohm@gmail.com`, change the first password, then delete `/opt/oneohm/ADMIN_FIRST_PASSWORD.txt`.
- [ ] Merge PR "ops: deploy fix, nightly off-server backups, health monitoring".

## MSG91 (SMS sign-in codes) — `.env` holds placeholders (`pending`)
- [ ] MSG91 → Settings → AuthKey (needs a mobile OTP): create a separate key `oneohm-oracle-prod`; set `MSG91_AUTH_KEY`.
- [ ] `MSG91_SENDER_ID=OHMENG`, `MSG91_LOGIN_TEMPLATE_ID=6a152a4d0a38ba40960671d2`, `MSG91_PASSWORD_RESET_TEMPLATE_ID=6a152a93dc645883af089c42`.
- [ ] All OTP templates show "Failed by DLT": re-submit on the DLT portal, then "Re-verify Template" in MSG91.
- [ ] Complete MSG91 KYC.
- [ ] Add funds (balance was ₹4.25 on 2 Dec 2026).
- [ ] Optional: DLT template for `##message##` SMS fallback, then `SMS_DELIVERY=msg91` and `MSG91_SMS_TEMPLATE_ID`.

## Razorpay — currently `RAZORPAY_MODE=off`, `RAZORPAYX_MODE=off`
- [ ] Create LIVE keys (`rzp_live_…`); set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`. The local `.env` only has test keys.
- [ ] **Switch day:** Razorpay webhook → `https://app.solaroneohm.in/api/v1/webhooks/razorpay` (events in DEPLOYMENT.md §5); `RAZORPAY_MODE=live`.
- [ ] RazorpayX when funded: `RAZORPAYX_MODE=live` (+ `RAZORPAYX_WEBHOOK_SECRET` if separate).

## WhatsApp — keys copied, `WHATSAPP_DELIVERY=log`
- [ ] Get the App Secret (Meta app → Settings → Basic); set `WHATSAPP_APP_SECRET`. Required before live.
- [ ] **Switch day:** point BOTH Meta webhook overrides (phone number AND WABA) to `https://app.solaroneohm.in/api/v1/webhooks/whatsapp`; set `WHATSAPP_DELIVERY=live`; stop the laptop worker so two systems never send.
- [ ] When the `staff_welcome` template is approved: `STAFF_INVITES=on` and a stable https `FIELD_APP_URL`.

## Other
- [ ] Push notifications: `EXPO_ACCESS_TOKEN`, `PUSH_DELIVERY=live` once apps are built with EAS.
- [ ] Marketing (optional): Meta / Google Ads app keys.
- [ ] Performance: pages are heavy (sign-in HTML 411 KB raw / 116 KB compressed, ~21 full renders/s on 2 OCPU). Fine for 46 staff; worth trimming for field staff on weak mobile data.
- [ ] Code: split `apps/api/src/modules/workforce/leave.service.ts` (< 250 lines) after `feat/duty-day-base` merges; make the file-size step blocking in `.github/workflows/deploy.yml`.

## Switch day
- [ ] Final data migration from Fly; check counts and money totals.
- [ ] DNS: decide root/`www` for `solaroneohm.in` (now on Fly).
- [ ] Shut down Fly after sign-off.
