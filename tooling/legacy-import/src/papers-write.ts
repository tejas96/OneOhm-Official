// The database side of the papers step: the rows, the checks before the commit, the list for
// the team to sort, and the undo.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type pg from 'pg';
import { releaseRun } from './guard.js';
import type { NewIds, PaperRow } from './papers-plan.js';
import { type FileStore, removeAll } from './papers-store.js';
import { type Ledger, reportsDir } from './shared.js';

export const AREA = 'papers';
const BATCH = 500;

export async function newIds(target: pg.Client): Promise<NewIds> {
  const map = async (oldTable: string, newTable: string) => {
    const { rows } = await target.query<{ old_id: string; new_id: string }>(
      'select old_id, new_id from legacy_import.id_map where old_table=$1 and new_table=$2',
      [oldTable, newTable],
    );
    return new Map(rows.map((r) => [r.old_id, r.new_id]));
  };
  return {
    customers: await map('customer_profiles', 'customers'),
    properties: await map('customer_properties', 'properties'),
    users: await map('users', 'users'),
  };
}

/** Papers the team filed itself count as checked, as in the app; they keep their old date. */
export async function insertPapers(target: pg.Client, rows: readonly PaperRow[]): Promise<void> {
  for (let at = 0; at < rows.length; at += BATCH) {
    const batch = JSON.stringify(rows.slice(at, at + BATCH));
    await target.query(
      `insert into documents (id, customer_id, property_id, category, source, name, storage_key,
         content_type, size_bytes, uploaded_by_user_id, checked_at, checked_by_user_id, created_at)
       select x.id, x."customerId", x."propertyId", x.category, 'upload', x.name, x."storageKey",
         x."contentType", x."sizeBytes", x."uploaderId", x."createdAt", x."uploaderId", x."createdAt"
       from jsonb_to_recordset($1::jsonb) as x(id uuid, "customerId" uuid, "propertyId" uuid,
         category text, name text, "storageKey" text, "contentType" text, "sizeBytes" int,
         "uploaderId" uuid, "createdAt" timestamptz)`,
      [batch],
    );
    await target.query(
      `insert into legacy_import.id_map (area, old_table, old_id, new_table, new_id)
       select $2, x."oldTable", x."oldId", 'documents', x.id
       from jsonb_to_recordset($1::jsonb) as x("oldTable" text, "oldId" text, id uuid)`,
      [batch, AREA],
    );
  }
}

/** Compares what the database now holds with the plan, inside the open transaction. */
export async function checkPapers(
  target: pg.Client,
  rows: readonly PaperRow[],
  ledger: Ledger,
): Promise<void> {
  const mine = `from documents d join legacy_import.id_map m on m.new_id = d.id and m.area = '${AREA}'`;
  const found = await target.query<{ category: string; n: number }>(
    `select d.category, count(*)::int n ${mine} group by 1`,
  );
  const now = new Map(found.rows.map((r) => [r.category, r.n]));
  const planned = new Map<string, number>();
  for (const row of rows) planned.set(row.category, (planned.get(row.category) ?? 0) + 1);
  for (const category of new Set([...planned.keys(), ...now.keys()]))
    ledger.total(`papers in ${category}`, planned.get(category) ?? 0, now.get(category) ?? 0);
  const sums = await target.query<{ bytes: string; own_site: number }>(
    `select coalesce(sum(d.size_bytes), 0)::text bytes,
       (count(*) filter (where p.customer_id = d.customer_id))::int own_site
     ${mine} left join properties p on p.id = d.property_id`,
  );
  ledger.total(
    'bytes',
    rows.reduce((sum, r) => sum + r.sizeBytes, 0),
    sums.rows[0]?.bytes ?? '0',
  );
  ledger.total('papers on a site of their own customer', rows.length, sums.rows[0]?.own_site ?? 0);
}

/** The papers with an unclear label, for the team to move to the right folder in the app. */
export async function writeSortList(
  target: pg.Client,
  rows: readonly PaperRow[],
): Promise<string | null> {
  const unsure = rows.filter((row) => row.unsure);
  if (unsure.length === 0) return null;
  const names = await target.query<{ id: string; name: string }>(
    'select id, name from customers where id = any($1::uuid[])',
    [unsure.map((row) => row.customerId)],
  );
  const nameOf = new Map(names.rows.map((r) => [r.id, r.name]));
  const dir = process.env.LEGACY_REPORTS_DIR ?? reportsDir;
  mkdirSync(dir, { recursive: true });
  const path = join(dir, `papers-to-sort-${new Date().toISOString().replace(/[:.]/g, '-')}.md`);
  const lines = unsure.map(
    (row) =>
      `| ${nameOf.get(row.customerId) ?? ''} | ${row.label || 'none'} | ${row.name} | ${row.createdAt.slice(0, 10)} |`,
  );
  writeFileSync(
    path,
    `# Papers to sort (${unsure.length})\n\nKept with the staff only.\n\n| Customer | Old label | File | Added |\n|---|---|---|---|\n${lines.join('\n')}\n`,
    { mode: 0o600 },
  );
  return path;
}

const leftoverFile = () => join(filesDir(), 'files-to-remove.json');

/** The private folder with the old files, outside the repo. */
export function filesDir(): string {
  const dir = process.env.LEGACY_FILES_DIR;
  if (!dir) throw new Error('Set LEGACY_FILES_DIR (see README).');
  return dir;
}

/** Notes files that must go. The next import or undo removes them, never a run that is saved. */
export function noteFiles(keys: readonly string[]): string[] {
  const list = leftoverFile();
  const before = existsSync(list) ? (JSON.parse(readFileSync(list, 'utf8')) as string[]) : [];
  const all = [...new Set([...before, ...keys])];
  if (all.length > 0) writeFileSync(list, JSON.stringify(all), { mode: 0o600 });
  return all;
}

/**
 * Removes stored files. Their names are kept on this computer until all are gone, so ID papers
 * never stay behind unseen when the storage or the connection fails half way.
 */
export async function removeFiles(store: FileStore, keys: readonly string[]): Promise<void> {
  const all = noteFiles(keys);
  if (all.length === 0) return;
  await removeAll(store, all);
  rmSync(leftoverFile());
}

/** The rows first, in one transaction; the files only after they are gone from the database. */
export async function undoPapers(target: pg.Client, store: FileStore): Promise<number> {
  await target.query('begin');
  await releaseRun(target, AREA);
  const { rows } = await target.query<{ storage_key: string }>(
    `delete from documents d using legacy_import.id_map m
     where m.area = $1 and m.new_table = 'documents' and d.id = m.new_id
     returning d.storage_key`,
    [AREA],
  );
  await target.query('delete from legacy_import.id_map where area=$1', [AREA]);
  await target.query('commit');
  // The app keeps a small preview beside each photo (apps/api thumbnail-image.ts).
  await removeFiles(
    store,
    rows.flatMap((r) => [r.storage_key, `${r.storage_key}.thumb.webp`]),
  );
  return rows.length;
}
