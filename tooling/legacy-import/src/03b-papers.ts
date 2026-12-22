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
import { countOthers, type OldPaper, readPapers } from './papers-source.js';
import {
  assertOwnStorage,
  type FileStore,
  openStore,
  putChecked,
  removeAll,
} from './papers-store.js';
import {
  AREA,
  checkPapers,
  insertPapers,
  newIds,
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
const filesDir = () => setting('LEGACY_FILES_DIR');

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

async function importPapers(old: pg.Client, target: pg.Client): Promise<void> {
  await mayRun(target);
  const store = openStore();
  await assertOwnStorage(target, store);
  const papers = await readPapers(old);
  const others = await countOthers(old);
  if (others.noSite > 0)
    throw new Error(`${others.noSite} papers have no site. Look at them first.`);
  const inTable = papers.filter((p) => p.table === 'documents').length;
  const ledger = new Ledger(AREA, {
    documents: inTable,
    'customer_properties.documents': papers.length - inTable,
  });
  ledger.total(
    'all old files: this step + later steps + deleted',
    others.all,
    inTable + others.later + others.deleted,
  );
  const rows = planPapers(papers, await fetchAll(papers), await newIds(target), ledger);
  const failed =
    ledger.ids('documents', 'failed').size +
    ledger.ids('customer_properties.documents', 'failed').size;
  if (failed > 0) {
    ledger.finish();
    throw new Error(`${failed} papers cannot be moved yet (see the report). Nothing was saved.`);
  }
  try {
    await upload(store, rows);
    await target.query('begin');
    await claimRun(target, AREA);
    await insertPapers(target, rows);
    await checkPapers(target, rows, ledger);
    await commitIfComplete(target, ledger);
  } catch (error) {
    await target.query('rollback');
    // Asked, not assumed: a commit that was saved although its answer got lost keeps its files.
    const saved = await target.query('select 1 from legacy_import.runs where area = $1', [AREA]);
    if (saved.rowCount === 0)
      await removeAll(
        store,
        rows.map((row) => row.storageKey),
      );
    throw error;
  }
  const list = await writeSortList(target, rows);
  say(
    `Papers moved: ${rows.length}. For later steps: ${others.later}. Deleted in the old app: ${others.deleted}.`,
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
