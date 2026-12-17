// Step 16 numbers and checks: the new project numbers (owner Q4) and the old → new totals.
import type pg from 'pg';
import type { Old } from './05-projects.js';
import { indiaDay } from './project-steps.js';
import { AREA, type ProjectCtx } from './project-write.js';
import type { Ledger } from './shared.js';

/** New numbers (Q4): kept on a re-run; new ones follow the year's highest app number. */
export async function codes(target: pg.Client, data: Old, ctx: ProjectCtx) {
  const { rows } = await target.query<{ old_id: string; code: string }>(
    `select m.old_id, p.code from legacy_import.id_map m join projects p on p.id = m.new_id
     where m.area = $1 and m.new_table = 'projects'`,
    [AREA],
  );
  const kept = new Map(rows.map((r) => [r.old_id, r.code]));
  const all = await target.query<{ code: string }>('select code from projects');
  const next = new Map<string, number>();
  for (const { code } of all.rows) {
    const m = /^OH-(\d{4})-(\d+)$/.exec(code);
    if (m) next.set(String(m[1]), Math.max(next.get(String(m[1])) ?? 0, Number(m[2])));
  }
  const out = new Map<string, string>();
  for (const p of data.projects) {
    if (!ctx.quotations.has(String(p.quote_id))) continue;
    const old = kept.get(String(p.id));
    if (old) out.set(String(p.id), old);
    else {
      const year = String(p.start_date ?? indiaDay(p.created_at as Date)).slice(0, 4);
      const n = (next.get(year) ?? 0) + 1;
      next.set(year, n);
      out.set(String(p.id), `OH-${year}-${String(n).padStart(3, '0')}`);
    }
  }
  return out;
}

export async function checkTotals(target: pg.Client, data: Old, ctx: ProjectCtx, ledger: Ledger) {
  const want = data.projects.filter((p) => ctx.quotations.has(String(p.quote_id)));
  const { rows } = await target.query<Record<string, string>>(
    `select count(*) n, count(*) filter (where p.status='active') active,
       count(*) filter (where p.status='completed') completed, count(*) filter (where p.status='cancelled') cancelled,
       count(*) filter (where p.manager_user_id is null) no_manager,
       count(*) filter (where q.id is null or q.status <> 'accepted') bad_quote
     from legacy_import.id_map m join projects p on p.id = m.new_id left join quotations q on q.id = p.quotation_id
     where m.area = $1 and m.new_table = 'projects'`,
    [AREA],
  );
  const got = rows[0] ?? {};
  ledger.total(
    'projects moved (old projects with an imported accepted quote)',
    want.length,
    Number(got.n),
  );
  for (const s of ['active', 'completed', 'cancelled'])
    ledger.total(s, want.filter((p) => p.status === s).length, Number(got[s]));
  ledger.total('projects without a manager', 0, Number(got.no_manager));
  ledger.total('projects without their accepted quotation', 0, Number(got.bad_quote));
}
