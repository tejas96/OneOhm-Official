# Legacy import (old Fly OneOhm → new OneOhm)

Step-by-step, one small script per area, written at that step. Plan and rules:
`docs/migration/LEGACY-MAPPING-PLAN.md`.

- `src/shared.ts` — the only shared code: connections, the `legacy_import.id_map` (old id → new id,
  so steps can link records and be undone), and the check report that
  accounts for every old record (moved / skipped with reason / failed) and compares totals.
- `src/guard.ts` — one run per area, undo rules, and the check that the target is practice or live.
- `src/staff-links.ts` — links the old login of a person who is already in the new app (the owner).
- `src/NN-<area>.ts` — one script per area, run in order.
- `reports/` — check reports (git-ignored: they can name records).

## Safety

- The old data is a read-only restored copy (`OLD_DATABASE_URL`, default the local scratch DB on
  port 5470). The live Fly database is never written.
- The target (`NEW_DATABASE_URL`) must be local unless `ALLOW_REMOTE_TARGET=yes` is set on purpose.
- Before each step, back up the target:
  `docker exec oneohm-new-practice pg_dump -U oneohm -Fc oneohm > reports/before-<step>.dump`
  and restore with `pg_restore --clean --if-exists`.
- **One run per area.** A second run stops before it writes anything. To import again, undo first.
- The staff and catalog steps are all or nothing: if one record fails, nothing is saved.
- The customers step checks its totals before it commits: if the check does not add up, nothing
  is saved, and the report says why.
- The new-products step (`03c-new-products.ts`) adds panels and inverters the old app got after the
  catalog step. Run it right before `04-quotations.ts`: a quote whose product is missing cannot move.
  It never changes a product that is already there.
- The quotations step also checks its totals before it commits: one failed quote saves nothing.
- Aadhaar numbers are locked with `PEOPLE_ENCRYPTION_KEY`, the key of the app on the target. Only a
  database with the practice mark may leave it out (then the app's development key is used). The
  step stops when the key cannot open a value the target already holds. When the target holds no
  locked value yet, it also needs `PEOPLE_KEY_FINGERPRINT`: the first 16 hex characters of SHA-256
  over the key bytes, worked out on the server so the key itself is never shown:
  `grep '^PEOPLE_ENCRYPTION_KEY=' /opt/oneohm/.env | cut -d= -f2- | base64 -d | sha256sum | cut -c1-16`
- The projects step locks the Aadhaar number in the report facts with the same key. It needs the
  column `project_facts.value_enc`, so deploy the app version that has it before you run the step.
- The customers step needs `LEADS_NEW_OWNER`: the email, on the target, of the person who gets the
  open leads of people who have left. That person must be active and have a role that manages leads.
  The step stops when an open lead needs a new owner and none is set.
- The customers undo also removes the customer groups the import made, unless a customer added
  later uses one. Groups that were there before the import are never touched.
- People who were in the new app before the import are linked only. The import never changes them,
  and undo never deletes them.
- A database without the table `legacy_import.practice` counts as live, also through an SSH tunnel.
  Live needs `ALLOW_REMOTE_TARGET=yes` to import and `ALLOW_LIVE_UNDO=yes` to undo.
- Each script supports `--undo`, which removes exactly the rows its area created (from `id_map`),
  later steps first.
- The papers step (`03b-papers.ts`, rules in `docs/migration/specs/papers-decisions.md`) only reads
  the old storage. It stops when the `STORAGE_*` settings are not the storage of the target
  database. Files go up first, each one compared with the original; the rows are saved after that,
  all or nothing. A stopped run can simply be started again. Undo removes the rows, then the files.
  Old files that are gone or broken stop the run until `PAPERS_BROKEN_OK` says how many are fine.
- `LEGACY_FILES_DIR` holds ID papers of customers. Keep it outside the repo and delete it when the
  import is done.
- No `outbox` rows are written, so nothing is sent to customers or staff.

## Run (practice on the Mac)

```bash
export NEW_DATABASE_URL=postgres://oneohm:practice@127.0.0.1:5471/oneohm
# once, on the practice database only (never on live):
docker exec oneohm-new-practice psql -U oneohm -d oneohm \
  -c 'create schema if not exists legacy_import; create table legacy_import.practice ()'
pnpm --filter @oneohm/legacy-import exec tsx src/01-staff.ts          # import
pnpm --filter @oneohm/legacy-import exec tsx src/01-staff.ts --undo   # take it back out
```

### Customer papers (after 03-customers)

```bash
export OLD_FILES_URL=…        # the old storage, https://<bucket>.fly.storage.tigris.dev
export LEGACY_FILES_DIR=…     # a private folder outside the repo (about 1 GB)
export STORAGE_ENDPOINT=… STORAGE_BUCKET=… STORAGE_ACCESS_KEY=… STORAGE_SECRET_KEY=…  # of the target
pnpm --filter @oneohm/legacy-import exec tsx src/03b-papers.ts --fetch   # days before: brings the files here
pnpm --filter @oneohm/legacy-import exec tsx src/03b-papers.ts           # import
pnpm --filter @oneohm/legacy-import exec tsx src/03b-papers.ts --check   # reads every file back
```

Build the shared packages first (`pnpm --filter "@oneohm/domain..." build`): the tool uses the app's
own rules for file types, folders and consumer numbers.
