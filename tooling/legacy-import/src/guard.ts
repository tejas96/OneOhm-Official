// Safety rules every import script shares: an area is imported once, never overwritten, and
// taken back out only on purpose and in reverse order.
import type pg from 'pg';

/** The order of the steps. A later step links to the records of the earlier ones. */
const ORDER = [
  'staff',
  'catalog',
  'customers',
  'papers',
  'new_products',
  'quotations',
  'projects',
] as const;
export type Area = (typeof ORDER)[number];

async function areasWithData(target: pg.Client): Promise<Set<string>> {
  const r = await target.query<{ area: string }>(
    'select area from legacy_import.runs union select area from legacy_import.id_map',
  );
  return new Set(r.rows.map((x) => x.area));
}

/**
 * Call right after `begin`. Records the run in the same transaction, so a failed run leaves no
 * trace and may be tried again, and a second run stops before it writes anything.
 */
export async function claimRun(target: pg.Client, area: Area): Promise<void> {
  // The host check in connect() cannot see through an SSH tunnel (live looks like 127.0.0.1).
  if (!(await isPractice(target)) && process.env.ALLOW_REMOTE_TARGET !== 'yes') {
    throw new Error('This is not a practice database. Set ALLOW_REMOTE_TARGET=yes on purpose.');
  }
  await target.query("select pg_advisory_xact_lock(hashtext('legacy_import'))");
  if ((await areasWithData(target)).has(area)) {
    throw new Error(`"${area}" is already imported here. A second run is blocked.`);
  }
  await target.query('insert into legacy_import.runs (area, finished_at) values ($1, now())', [
    area,
  ]);
}

/** A practice database is marked by hand (see README). A database without the mark is live. */
export async function isPractice(target: pg.Client): Promise<boolean> {
  const r = await target.query<{ practice: boolean }>(
    "select to_regclass('legacy_import.practice') is not null as practice",
  );
  return r.rows[0]?.practice === true;
}

/** Call right after `begin` in an undo. Frees the area, so it can be imported again. */
export async function releaseRun(target: pg.Client, area: Area): Promise<void> {
  if (!(await isPractice(target)) && process.env.ALLOW_LIVE_UNDO !== 'yes') {
    throw new Error('This is not a practice database. Set ALLOW_LIVE_UNDO=yes on purpose.');
  }
  await target.query("select pg_advisory_xact_lock(hashtext('legacy_import'))");
  const present = await areasWithData(target);
  const later = ORDER.slice(ORDER.indexOf(area) + 1).filter((a) => present.has(a));
  if (later.length) throw new Error(`Undo these first: ${later.reverse().join(', ')}.`);
  await target.query('delete from legacy_import.runs where area = $1', [area]);
}
