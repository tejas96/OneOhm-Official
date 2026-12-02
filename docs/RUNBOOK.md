# OneOhm production run book

One page for whoever looks after the live system. Details: `docs/DEPLOYMENT.md` §4b–4d.
Open items before go-live: `docs/ORACLE-GO-LIVE-CHECKLIST.md`.

## Where things are

| What | Where |
|---|---|
| App | https://app.solaroneohm.in (sign-in page; API health: `/api/v1/health/ready`) |
| Server | Oracle Cloud, tenancy `apponeohm`, region Mumbai, compartment `oneohm-prod`, VM `oneohm-prod-01` (130.210.29.172, Arm 2 CPU / 12 GB, Always Free) |
| Log in | `ssh -i ~/.ssh/oneohm_oracle ubuntu@130.210.29.172` (key only; no passwords) |
| Secrets | `/opt/oneohm/.env` on the VM only (chmod 600, owner `deploy`) |
| Code and deploys | GitHub `tejas96/OneOhm-Official`, workflow **CI / Deploy** |
| Backups | `/opt/oneohm/backups` and Oracle bucket `oneohm-backups` |
| Alerts | Oracle topic `oneohm-alerts` → `app.oneohm@gmail.com`; budget `oneohm-monthly-100` |
| DNS | Hostinger, domain `solaroneohm.in`, record `A app → 130.210.29.172` |

All commands below run on the VM. `/opt/oneohm` belongs to user `deploy`, so switch to it first
and set the `dc` shortcut used in this page (type `exit` to get back to `ubuntu` for `sudo` commands):

```bash
sudo -iu deploy
cd /opt/oneohm/current && export ONEOHM_IMAGE_PREFIX=ghcr.io/tejas96/oneohm ONEOHM_TAG=$(cat /opt/oneohm/current-tag)
alias dc='docker compose -f docker/compose.production.yaml --env-file /opt/oneohm/.env'
```

## Everyday tasks

| Task | How |
|---|---|
| Deploy new code | Merge to `main`. GitHub checks, builds and deploys; it rolls back by itself if health fails. |
| Roll back | GitHub → Actions → CI / Deploy → Run workflow → enter an older commit sha. Migrations are not undone. |
| See what is live | `cat /opt/oneohm/current-tag`; history in `/opt/oneohm/deploys.log` |
| Status | `dc ps` |
| Logs | `dc logs -f --tail 100 api` (also `web`, `worker`, `caddy`, `postgres`, `temporal`) |
| Restart one part | `dc restart api` |
| Restart everything | `dc up -d --no-build` |
| Change a setting | `nano /opt/oneohm/.env`, then `dc up -d --no-build` (quote values that contain spaces) |
| Server reboot | `sudo reboot` — everything starts by itself (Docker and timers are enabled) |

## When an alert email arrives

| Alert | First look |
|---|---|
| `oneohm-site-down` | `dc ps`; `dc logs --tail 100 api web caddy`; `curl -s https://app.solaroneohm.in/api/v1/health/ready` |
| `oneohm-server-silent` | Oracle console → Compute → Instances → `oneohm-prod-01`: is it running? Start it; check `journalctl -u oneohm-health -n 20` |
| `oneohm-service-down` | `dc ps -a` shows which part stopped; `dc logs --tail 100 <part>`; `dc up -d --no-build` |
| `oneohm-backup-missing` | `journalctl -u oneohm-backup -n 80`; run again: `sudo systemctl start oneohm-backup.service` |
| `oneohm-disk-high` | `df -h /`; `docker system df`; `docker image prune -af --filter until=168h`; old dumps in `/opt/oneohm/backups` |
| `oneohm-memory-high` | `free -h`; `docker stats --no-stream`; restart the biggest part |
| `oneohm-tls-expiring` | `dc logs caddy`; check the DNS record still points at the VM |
| Budget email (₹1+ spent) | Oracle console → Billing → Cost analysis: find what is not Always Free and stop it |

## Backups and restore

- Nightly 02:00 IST (`oneohm-backup.timer`), also before every deploy. 14 daily + 8 weekly dumps; files never deleted off-server.
- Prove a backup works (touches nothing live): `bash /opt/oneohm/current/scripts/restore-test.sh` (as `deploy`)
- Real restore of the database (stops the app for a few minutes):
  1. `OCI_CLI_AUTH=instance_principal oci os object get -bn oneohm-backups --name db/daily/<file>.dump --file /tmp/restore.dump`
  2. `dc stop api worker web`
  3. `dc cp /tmp/restore.dump postgres:/tmp/r.dump && dc exec postgres pg_restore -U oneohm -d oneohm --clean --if-exists /tmp/r.dump`
  4. `dc up -d --no-build`, then open the app and check.
- Files: `OCI_CLI_AUTH=instance_principal oci os object bulk-download -bn oneohm-backups --prefix files/ --download-dir /tmp/files`, then copy back into the bucket with rclone (see `backup-nightly.sh`).

## If the whole VM is lost

1. Oracle console: create a new A1 VM (2 OCPU / 12 GB, Ubuntu 24.04, `oneohm-vcn` public subnet, key `oneohm_oracle.pub`). Update the dynamic group rule to the new instance OCID.
2. Repeat `docs/DEPLOYMENT.md` §2 (iptables 80/443, Docker), create user `deploy` with the GitHub deploy key, `/opt/oneohm/{releases,backups}`.
3. Restore `/opt/oneohm/.env` (keep a copy in the password manager) and update GitHub secret `DEPLOY_HOST` / `DEPLOY_KNOWN_HOSTS` and the DNS A record if the IP changed.
4. Run the deploy workflow, restore the newest dump and files as above, install the timers from `infrastructure/systemd/`.

At most one day of data is at risk (last nightly backup).

## Cost guard

Everything runs inside Oracle Always Free. Never resize the VM above 2 OCPU / 12 GB, never add a second
VM, block volume or load balancer without checking the price first. The budget alert fires on ₹1.
