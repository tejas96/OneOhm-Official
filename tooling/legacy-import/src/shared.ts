// Shared pieces for the step-by-step legacy import. Each area has its own script; this file
// holds only what every step needs: the two connections, the old→new id map, and the
// account-for-every-record check report. See docs/migration/LEGACY-MAPPING-PLAN.md.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

export type Outcome = 'moved' | 'skipped' | 'failed';

const here = dirname(fileURLToPath(import.meta.url));
export const reportsDir = join(here, '..', 'reports');

/** Old system: the read-only restored copy. New system: the target being filled. */
export function connect(): { old: pg.Client; target: pg.Client } {
  const oldUrl = process.env.OLD_DATABASE_URL ?? 'postgres://postgres:scratch@127.0.0.1:5470/old';
  const targetUrl = process.env.NEW_DATABASE_URL;
  if (!targetUrl) throw new Error('Set NEW_DATABASE_URL (the new OneOhm database to fill).');
  const host = new URL(targetUrl).hostname;
  if (
    !['127.0.0.1', 'localhost', 'postgres'].includes(host) &&
    process.env.ALLOW_REMOTE_TARGET !== 'yes'
  ) {
    throw new Error(`Refusing to write to ${host}: set ALLOW_REMOTE_TARGET=yes on purpose.`);
  }
  return {
    old: new pg.Client({ connectionString: oldUrl, keepAlive: true }),
    target: new pg.Client({ connectionString: targetUrl, keepAlive: true }),
  };
}

/** Creates the import bookkeeping schema once. It lives beside the app tables, never inside them. */
export async function ensureShared(target: pg.Client): Promise<void> {
  await target.query(`
    create schema if not exists legacy_import;
    create table if not exists legacy_import.id_map (
      area text not null,
      old_table text not null,
      old_id text not null,
      new_table text not null,
      new_id uuid not null,
      created_at timestamptz not null default now(),
      primary key (old_table, old_id, new_table)
    );
    create index if not exists id_map_new on legacy_import.id_map (new_table, new_id);
    create table if not exists legacy_import.runs (
      id bigserial primary key,
      area text not null,
      started_at timestamptz not null default now(),
      finished_at timestamptz,
      summary jsonb
    );`);
}

export async function mapped(
  target: pg.Client,
  oldTable: string,
  oldId: string,
  newTable: string,
): Promise<string | undefined> {
  const r = await target.query<{ new_id: string }>(
    'select new_id from legacy_import.id_map where old_table=$1 and old_id=$2 and new_table=$3',
    [oldTable, oldId, newTable],
  );
  return r.rows[0]?.new_id;
}

export async function remember(
  target: pg.Client,
  area: string,
  oldTable: string,
  oldId: string,
  newTable: string,
  newId: string,
): Promise<void> {
  await target.query(
    `insert into legacy_import.id_map (area, old_table, old_id, new_table, new_id)
     values ($1,$2,$3,$4,$5) on conflict (old_table, old_id, new_table) do update set new_id = excluded.new_id`,
    [area, oldTable, oldId, newTable, newId],
  );
}

type Row = {
  oldTable: string;
  oldId: string;
  outcome: Outcome;
  reason: string;
  newId?: string | undefined;
};

/**
 * Accounts for every old record of an area. `expect` gives the old totals per table; the
 * report fails loudly when moved + skipped + failed does not add up to them.
 */
export class Ledger {
  private rows: Row[] = [];
  private totals: Record<string, string> = {};
  constructor(
    private readonly area: string,
    private readonly expect: Record<string, number>,
  ) {}

  note(oldTable: string, oldId: string, outcome: Outcome, reason: string, newId?: string): void {
    this.rows.push({ oldTable, oldId, outcome, reason, newId });
  }

  /** The old ids of one table with this outcome so far. */
  ids(oldTable: string, outcome: Outcome): Set<string> {
    return new Set(
      this.rows.filter((r) => r.oldTable === oldTable && r.outcome === outcome).map((r) => r.oldId),
    );
  }

  /** Money or other totals to compare old vs new, e.g. total('milestones ₹', old, new). */
  total(label: string, oldValue: string | number, newValue: string | number): void {
    this.totals[label] =
      `${oldValue} → ${newValue}${String(oldValue) === String(newValue) ? ' ✓' : ' ✗ MISMATCH'}`;
  }

  /** Writes reports/<area>-<stamp>.md and .json; returns true when everything adds up. */
  finish(): boolean {
    const dir = process.env.LEGACY_REPORTS_DIR ?? reportsDir;
    mkdirSync(dir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const lines = [`# Import check: ${this.area} (${new Date().toISOString()})`, ''];
    let ok = true;
    lines.push(
      '| Old table | Old count | Moved | Skipped | Failed | Adds up |',
      '|---|---|---|---|---|---|',
    );
    for (const [table, count] of Object.entries(this.expect)) {
      const of = this.rows.filter((r) => r.oldTable === table);
      const n = (o: Outcome) => of.filter((r) => r.outcome === o).length;
      const unique = new Set(of.map((r) => r.oldId)).size;
      const adds = unique === count && of.length === count;
      ok &&= adds && n('failed') === 0;
      lines.push(
        `| ${table} | ${count} | ${n('moved')} | ${n('skipped')} | ${n('failed')} | ${adds ? '✓' : '✗'} |`,
      );
    }
    const reasons = new Map<string, number>();
    for (const r of this.rows.filter((x) => x.outcome !== 'moved')) {
      const k = `${r.oldTable} · ${r.outcome} · ${r.reason}`;
      reasons.set(k, (reasons.get(k) ?? 0) + 1);
    }
    if (reasons.size) {
      lines.push('', '## Skipped / failed, by reason', '', '| What | Count |', '|---|---|');
      for (const [k, v] of [...reasons].sort((a, b) => b[1] - a[1])) lines.push(`| ${k} | ${v} |`);
    }
    if (Object.keys(this.totals).length) {
      lines.push('', '## Totals old → new', '');
      for (const [k, v] of Object.entries(this.totals)) {
        lines.push(`- ${k}: ${v}`);
        ok &&= !v.includes('MISMATCH');
      }
    }
    lines.push(
      '',
      ok ? '**Result: every record accounted for. ✓**' : '**Result: NOT complete. ✗**',
    );
    const base = join(dir, `${this.area}-${stamp}`);
    writeFileSync(`${base}.md`, `${lines.join('\n')}\n`);
    writeFileSync(
      `${base}.json`,
      JSON.stringify({ area: this.area, ok, rows: this.rows, totals: this.totals }, null, 2),
    );
    process.stdout.write(`${lines.join('\n')}\n\nReport: ${base}.md\n`);
    return ok;
  }
}

/**
 * Commits the run's open transaction only when its ledger adds up. Otherwise it throws, the
 * caller rolls back, and nothing of the run is saved.
 */
export async function commitIfComplete(target: pg.Client, ledger: Ledger): Promise<void> {
  if (!ledger.finish()) {
    throw new Error('The import check does not add up (see the report). Nothing was saved.');
  }
  await target.query('commit');
}

/** Indian mobile → +91XXXXXXXXXX, or undefined when it is not one. */
export function phoneE164(raw: string | null | undefined): string | undefined {
  if (!raw) return undefined;
  const digits = raw.replace(/\D/g, '').replace(/^0+/, '');
  const ten = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
  return /^[6-9]\d{9}$/.test(ten) ? `+91${ten}` : undefined;
}

/** Rupees (numeric string or number) → integer paise, half up. */
export function rupeesToPaise(value: string | number | null | undefined): number {
  if (value === null || value === undefined || value === '') return 0;
  return Math.round(Number(value) * 100);
}

/** Trims, collapses spaces and title-cases free text such as departments. */
export function tidy(text: string | null | undefined): string | undefined {
  const t = text?.replace(/\s+/g, ' ').trim();
  return t ? t : undefined;
}

/** The one row a statement returns, or a clear error. */
export function one<T>(rows: readonly T[], what: string): T {
  const row = rows[0];
  if (row === undefined) throw new Error(`Expected ${what}, got nothing.`);
  return row;
}

/** Rows grouped by a key, in their original order (Map.groupBy without the ES2024 lib). */
export function groupBy<T>(rows: readonly T[], key: (row: T) => string): Map<string, T[]> {
  const out = new Map<string, T[]>();
  for (const row of rows) {
    const k = key(row);
    const list = out.get(k);
    if (list) list.push(row);
    else out.set(k, [row]);
  }
  return out;
}
