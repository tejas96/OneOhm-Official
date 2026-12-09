# Legacy import (old Fly OneOhm → new OneOhm)

Step-by-step, one small script per area, written at that step. Plan and rules:
`docs/migration/LEGACY-MAPPING-PLAN.md`.

- `src/shared.ts` — the only shared code: connections, the `legacy_import.id_map` (old id → new id,
  so steps can link records, re-run without duplicates, and be undone), and the check report that
  accounts for every old record (moved / skipped with reason / failed) and compares totals.
- `src/NN-<area>.ts` — one script per area, run in order.
- `reports/` — check reports (git-ignored: they can name records).

## Safety

- The old data is a read-only restored copy (`OLD_DATABASE_URL`, default the local scratch DB on
  port 5470). The live Fly database is never written.
- The target (`NEW_DATABASE_URL`) must be local unless `ALLOW_REMOTE_TARGET=yes` is set on purpose.
- Before each step, back up the target:
  `docker exec oneohm-new-practice pg_dump -U oneohm -Fc oneohm > reports/before-<step>.dump`
  and restore with `pg_restore --clean --if-exists`.
- Each script supports `--undo`, which removes exactly the rows its area created (from `id_map`).
- No `outbox` rows are written, so nothing is sent to customers or staff.

## Run (practice on the Mac)

```bash
export NEW_DATABASE_URL=postgres://oneohm:practice@127.0.0.1:5471/oneohm
pnpm --filter @oneohm/legacy-import exec tsx src/01-staff.ts          # import
pnpm --filter @oneohm/legacy-import exec tsx src/01-staff.ts --undo   # take it back out
```
