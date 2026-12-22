// Customer papers (after 03-customers): Aadhaar, PAN, bills, site photos, bank and DISCOM
// papers, sales invoices. Rules: docs/migration/specs/papers-decisions.md.
//   OLD_FILES_URL=… LEGACY_FILES_DIR=… pnpm exec tsx src/03b-papers.ts --fetch
//   NEW_DATABASE_URL=… STORAGE_ENDPOINT=… STORAGE_BUCKET=… STORAGE_ACCESS_KEY=… STORAGE_SECRET_KEY=…
//     (the same, then nothing to import, --check to read every file back, or --undo)
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type pg from 'pg';
import { claimRun } from './guard.js';
import { type Fetched, fetchPaper, inParallel, inspect } from './papers-fetch.js';
import { type PaperRow, planPapers } from './papers-plan.js';
import { countOld, type OldPaper, readPapers } from './papers-source.js';
import { assertOwnStorage, type FileStore, openStore, putChecked } from './papers-store.js';
import {
  AREA,
  checkPapers,
  filesDir,
  insertPapers,
  newIds,
  noteFiles,
  removeFiles,
  undoPapers,
  writeSortList,
} from './papers-write.js';
import { commitIfComplete, connect, ensureShared, Ledger } from './shared.js';

const say = (text: string) => process.stdout.write(`${text}\n`);
const mb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(0)} MB`;

function setting(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Set ${name} (see README).`);
  return value;
}

/** Every file on this computer; those already here are only checked. */
async function fetchAll(papers: readonly OldPaper[]): Promise<Fetched[]> {
  const options = { dir: filesDir(), base: setting('OLD_FILES_URL').replace(/\/+$/, '') };
  let done = 0;
  const files = await inParallel(papers, 12, async (paper) => {
    const file = await fetchPaper(paper, options);
    done += 1;
    if (done % 500 === 0) say(`  ${done} of ${papers.length} files`);
    return file;
  });
  const reasons = new Map<string, number>();
  for (const file of files) {
    const key = file.ok
      ? file.contentType
      : `${file.broken ? 'BROKEN' : 'NOT FETCHED'}: ${file.reason}`;
    reasons.set(key, (reasons.get(key) ?? 0) + 1);
  }
  say(
    `Files here: ${files.filter((f) => f.ok).length} of ${papers.length}, ${mb(files.reduce((sum, f) => sum + (f.ok ? f.size : 0), 0))}.`,
  );
  for (const [key, count] of reasons) say(`  ${key}: ${count}`);
  return files;
}

/** Stops before any work when this step may not run here. Nothing is written. */
async function mayRun(target: pg.Client): Promise<void> {
  await target.query('begin');
  try {
    const { rows } = await target.query<{ ready: boolean }>(
      "select exists (select 1 from legacy_import.runs where area = 'customers') as ready",
    );
    if (!rows[0]?.ready) throw new Error('Import the customers first (03-customers.ts).');
    await claimRun(target, AREA);
  } finally {
    await target.query('rollback');
  }
}

async function upload(store: FileStore, rows: readonly PaperRow[]): Promise<void> {
  let done = 0;
  await inParallel(rows, 8, async (row) => {
    const body = readFileSync(join(filesDir(), row.oldId));
    await putChecked(store, { key: row.storageKey, body, type: row.contentType, md5: row.md5 });
    done += 1;
    if (done % 500 === 0) say(`  ${done} of ${rows.length} papers stored`);
  });
}

/** Nobody may start a second copy while one is running: both would use the same places. */
async function lock(target: pg.Client): Promise<void> {
  const { rows } = await target.query<{ got: boolean }>(
    "select pg_try_advisory_lock(hashtext('legacy_papers')) as got",
  );
  if (!rows[0]?.got) throw new Error('Another papers run is going on.');
}

/** Files the old storage does not have any more are left out only when a person says how many. */
function acceptBroken(files: readonly Fetched[]): void {
  const broken = files.filter((file) => !file.ok && file.broken).length;
  if (broken !== Number(process.env.PAPERS_BROKEN_OK ?? 0))
    throw new Error(
      `${broken} old files are broken or gone. Look at them, then set PAPERS_BROKEN_OK=${broken}. Nothing was saved.`,
    );
}

/** After a failure: asks on a new connection whether the rows were saved, and cleans up if not. */
async function cleanUp(store: FileStore, rows: readonly PaperRow[]): Promise<void> {
  const keys = rows.map((row) => row.storageKey);
  const { target: again } = connect();
  again.on('error', () => undefined);
  try {
    await again.connect();
    const saved = await again.query('select 1 from legacy_import.runs where area = $1', [AREA]);
    if (saved.rowCount) say('The rows were saved before the failure. Run --check.');
    else await removeFiles(store, keys);
  } catch {
    noteFiles(keys);
    say('The stored files could not be removed now. The next run removes them.');
  } finally {
    await again.end().catch(() => undefined);
  }
}

async function importPapers(old: pg.Client, target: pg.Client): Promise<void> {
  await lock(target);
  await mayRun(target);
  const store = openStore();
  await assertOwnStorage(target, store);
  // Files a failed run could not take out go first.
  await removeFiles(store, []);
  const counts = await countOld(old);
  for (const [what, count] of Object.entries(counts.wrong))
    if (count > 0) throw new Error(`${count} ${what}. Look at them first.`);
  const papers = await readPapers(old);
  const inTable = papers.filter((p) => p.table === 'documents').length;
  const ledger = new Ledger(AREA, {
    documents: inTable,
    'customer_properties.documents': papers.length - inTable,
  });
  const later = Object.values(counts.later).reduce((sum, n) => sum + n, 0);
  ledger.total(
    'all old files: now + later + deleted',
    counts.all,
    inTable + later + counts.deleted,
  );
  const files = await fetchAll(papers);
  const rows = planPapers(papers, files, await newIds(target), ledger);
  const failed = [...new Set(papers.map((p) => p.table))].reduce(
    (sum, table) => sum + ledger.ids(table, 'failed').size,
    0,
  );
  if (failed > 0) {
    ledger.finish();
    throw new Error(`${failed} papers cannot be moved yet (see the report). Nothing was saved.`);
  }
  acceptBroken(files);
  try {
    await upload(store, rows);
    await target.query('begin');
    await claimRun(target, AREA);
    await insertPapers(target, rows);
    await checkPapers(target, rows, ledger);
    await commitIfComplete(target, ledger);
  } catch (error) {
    await target.query('rollback').catch(() => undefined);
    await cleanUp(store, rows);
    throw error;
  }
  const list = await writeSortList(target, rows);
  say(`Papers moved: ${rows.length}. Deleted in the old app: ${counts.deleted}.`);
  say(
    `For later steps: ${later} (${Object.entries(counts.later)
      .map(([k, n]) => `${k} ${n}`)
      .join(', ')}).`,
  );
  if (list) say(`To sort by the team: ${rows.filter((row) => row.unsure).length}, see ${list}`);
}

/** Reads every stored paper back and compares it with the file on this computer. */
async function checkStored(target: pg.Client): Promise<void> {
  const store = openStore();
  const { rows } = await target.query<{ old_id: string; storage_key: string }>(
    `select m.old_id, d.storage_key from legacy_import.id_map m join documents d on d.id = m.new_id where m.area = $1`,
    [AREA],
  );
  const same = await inParallel(rows, 8, async (row) => {
    const here = inspect(readFileSync(join(filesDir(), row.old_id)));
    const there = inspect(await store.read(row.storage_key));
    return here.ok && there.ok && here.sha256 === there.sha256;
  });
  const good = same.filter(Boolean).length;
  say(`Read back: ${good} of ${rows.length} papers are the same as the old file.`);
  if (rows.length === 0 || good !== rows.length) throw new Error('Not every paper is right.');
}

async function main(): Promise<void> {
  const flag = process.argv[2];
  if (flag && !['--fetch', '--check', '--undo'].includes(flag)) throw new Error(`What is ${flag}?`);
  if (flag === '--fetch') process.env.NEW_DATABASE_URL ??= 'postgres://127.0.0.1/not-used';
  const { old, target } = connect();
  const open = flag === '--fetch' ? [old] : [old, target];
  // A lost connection must reach the running query as an error, not stop the clean-up.
  for (const client of open) client.on('error', () => undefined);
  for (const client of open) await client.connect();
  try {
    if (flag === '--fetch') {
      const files = await fetchAll(await readPapers(old));
      if (files.some((file) => !file.ok && !file.broken)) process.exitCode = 1;
      return;
    }
    await ensureShared(target);
    if (flag === '--check') await checkStored(target);
    else if (flag === '--undo')
      say(`Undo: ${await undoPapers(target, openStore())} papers and their files removed.`);
    else await importPapers(old, target);
  } finally {
    for (const client of open) await client.end();
  }
}

void main();
