// Step 16 — projects and tasks. Owner decisions: docs/migration/step16-projects-gap-register.md.
// Each old project with an imported accepted quotation → a new project (new OH-YYYY-NNN number)
// with the new app's task list ticked from the old steps, its team, manager, report facts and
// history. Nothing is sent: no outbox rows. Needs feat/project-import-facts and Steps 12–15.
//   NEW_DATABASE_URL=… [SWITCH_DAY=YYYY-MM-DD] pnpm exec tsx src/05-projects.ts [--undo]
import pg from 'pg';
import { claimRun, releaseRun } from './guard.js';
import { writeArchive } from './project-archive.js';
import { checkTotals, codes } from './project-checks.js';
import { importChangeRequests } from './project-requests.js';
import { indiaDay, type Row, type Template } from './project-steps.js';
import { AREA, type Person, type ProjectCtx, writeProject } from './project-write.js';
import { connect, ensureShared, groupBy, Ledger, mapped } from './shared.js';
import { peopleKey } from './target-key.js';

pg.types.setTypeParser(1082, (v: string) => v); // dates stay YYYY-MM-DD

async function readOld(old: pg.Client) {
  const all = (sql: string) => old.query<Row>(sql).then((r) => r.rows);
  return {
    projects: await all(`select p.*, v.project_completion_weeks weeks, cp.wants_loan,
        cp.financing_bank from projects p left join quote_versions v on v.id = p.contract_quote_version_id
        left join customer_properties cp on cp.id = p.property_id order by p.project_number`),
    project_tasks:
      await all(`select t.* from project_tasks t left join workflow_steps w on w.id = t.workflow_step_id
        order by t.project_id, w.sequence_order, w.code, t.created_at, t.id`),
    workflow_steps: await all('select * from workflow_steps order by sequence_order, code'),
    project_team_members: await all('select * from project_team_members order by created_at, id'),
    project_chat_messages: await all('select * from project_chat_messages order by created_at'),
    sites: await all(`select id, customer_id, change_requests from customer_properties
        where jsonb_typeof(change_requests) = 'array' and jsonb_array_length(change_requests) > 0`),
    users: await all('select id, first_name, last_name from users'),
  };
}
export type Old = Awaited<ReturnType<typeof readOld>>;

const LOAN_STEPS = new Set(['LOAN-001', 'LOAN-003', 'LOAN-005', 'LOAN-007']);

async function context(target: pg.Client, data: Old): Promise<ProjectCtx> {
  const map = (oldTable: string, newTable: string) =>
    target
      .query<{ old_id: string; new_id: string }>(
        'select old_id, new_id from legacy_import.id_map where old_table=$1 and new_table=$2',
        [oldTable, newTable],
      )
      .then((r) => new Map(r.rows.map((x) => [x.old_id, x.new_id])));
  const library = await target.query<Template>(
    'select * from task_templates where active order by position',
  );
  const people = await target.query<{ id: string; active: boolean; roles: string[] }>(
    `select u.id, u.status = 'active' active, coalesce(array_agg(r.key) filter (where r.key is not null), '{}') roles
     from users u left join user_roles ur on ur.user_id = u.id left join roles r on r.id = ur.role_id
     group by u.id`,
  );
  const msedcl = await target.query<{ id: string }>("select id from discoms where code='MSEDCL'");
  const manager = await target.query<{ id: string }>(
    "select id from users where full_name = $1 and status = 'active'",
    [process.env.DEFAULT_MANAGER ?? 'A.B. Jamdade'],
  );
  if (!msedcl.rows[0] || !manager.rows[0])
    throw new Error('MSEDCL or the default manager is missing.');
  const steps = new Map(data.workflow_steps.map((s) => [String(s.id), s]));
  const names = new Map(
    data.users.map((u) => [String(u.id), `${u.first_name ?? ''} ${u.last_name ?? ''}`.trim()]),
  );
  return {
    target,
    library: library.rows,
    users: await map('users', 'users'),
    people: new Map(
      people.rows.map((p): [string, Person] => [
        p.id,
        { active: p.active, roles: new Set(p.roles) },
      ]),
    ),
    quotations: await map('quotes', 'quotations'),
    msedcl: msedcl.rows[0].id,
    defaultManager: manager.rows[0].id,
    key: await peopleKey(
      target,
      process.env.PEOPLE_ENCRYPTION_KEY,
      process.env.PEOPLE_KEY_FINGERPRINT,
    ),
    switchDay: process.env.SWITCH_DAY ?? indiaDay(new Date()),
    stepCode: (t) => String(steps.get(String(t.workflow_step_id))?.code ?? '').trim(),
    stepName: (t) =>
      String(
        t.name_override ?? steps.get(String(t.workflow_step_id))?.name ?? t.name ?? 'Step',
      ).trim(),
    oldName: (id) => (id ? names.get(String(id)) || undefined : undefined),
  };
}

async function main(): Promise<void> {
  const { old, target } = connect();
  await old.connect();
  await target.connect();
  await ensureShared(target);
  if (process.argv.includes('--undo')) return undo(target).finally(() => close(old, target));
  const data = await readOld(old);
  const ledger = new Ledger(AREA, {
    projects: data.projects.length,
    project_tasks: data.project_tasks.length,
    project_team_members: data.project_team_members.length,
    workflow_steps: data.workflow_steps.length,
    project_chat_messages: data.project_chat_messages.length,
    site_change_requests: data.sites.reduce(
      (n, s) => n + (s.change_requests as unknown[]).length,
      0,
    ),
  });
  const ctx = await context(target, data);
  await target.query('begin');
  try {
    await claimRun(target, AREA);
    const moved = await importProjects(ctx, data, ledger);
    await importChangeRequests(ctx, data, ledger, moved);
    for (const s of data.workflow_steps)
      ledger.note(
        'workflow_steps',
        String(s.id),
        'skipped',
        'old task kind: mapped to the new task list (archived)',
      );
    for (const m of data.project_chat_messages)
      ledger.note('project_chat_messages', String(m.id), 'skipped', 'owner Q7: archived');
    await target.query('commit');
  } catch (e) {
    await target.query('rollback');
    throw e;
  }
  await checkTotals(target, data, ctx, ledger);
  writeArchive(data, ledger);
  const ok = ledger.finish();
  await close(old, target);
  process.exitCode = ok ? 0 : 1;
}

async function importProjects(ctx: ProjectCtx, data: Old, ledger: Ledger) {
  const tasksOf = groupBy(data.project_tasks, (t) => String(t.project_id));
  const teamOf = groupBy(data.project_team_members, (m) => String(m.project_id));
  const numbers = await codes(ctx.target, data, ctx);
  const moved = new Map<string, string>(); // old site id → new project id
  for (const p of data.projects) {
    const tasks = tasksOf.get(String(p.id)) ?? [];
    const team = teamOf.get(String(p.id)) ?? [];
    const live = tasks.filter((t) => t.deleted_at === null);
    const code = numbers.get(String(p.id));
    const skip = (why: string, outcome: 'skipped' | 'failed' = 'skipped') => {
      ledger.note('projects', String(p.id), outcome, why);
      for (const t of tasks)
        ledger.note('project_tasks', String(t.id), outcome, `project not moved: ${why}`);
      for (const m of team)
        ledger.note('project_team_members', String(m.id), outcome, `project not moved: ${why}`);
    };
    if (!code) {
      skip('cancelled, its quote was voided (owner Q1: archived)');
      continue;
    }
    await ctx.target.query('savepoint project');
    try {
      const loan = p.wants_loan === true || live.some((t) => LOAN_STEPS.has(ctx.stepCode(t)));
      const w = await writeProject(ctx, {
        project: p,
        projectId: await mapped(ctx.target, 'projects', String(p.id), 'projects'),
        code,
        tasks: live,
        team,
        loan,
        lender: (p.financing_bank as string | null) ?? null,
        weeks: Number(p.weeks ?? 4) || 4,
      });
      await ctx.target.query('release savepoint project');
      moved.set(String(p.property_id), w.id);
      ledger.note('projects', String(p.id), 'moved', `project ${code} (${String(p.status)})`, w.id);
      for (const t of tasks) {
        const newId = w.taskIds.get(String(t.id));
        if (t.deleted_at !== null)
          ledger.note(
            'project_tasks',
            String(t.id),
            'skipped',
            'deleted in the old app (archived)',
          );
        else if (newId)
          ledger.note('project_tasks', String(t.id), 'moved', 'matched to a new task', newId);
        else
          ledger.note(
            'project_tasks',
            String(t.id),
            'skipped',
            'no matching new task: listed in the project history (owner Q3)',
          );
      }
      for (const m of team) {
        const user = ctx.users.get(String(m.user_id));
        if (m.deleted_at !== null)
          ledger.note(
            'project_team_members',
            String(m.id),
            'skipped',
            'removed in the old app (archived)',
          );
        else if (user && w.team.includes(user))
          ledger.note('project_team_members', String(m.id), 'moved', 'project team', w.id);
        else
          ledger.note(
            'project_team_members',
            String(m.id),
            'skipped',
            'person not active in the new app',
          );
      }
    } catch (e) {
      await ctx.target.query('rollback to savepoint project');
      skip(e instanceof Error ? e.message : String(e), 'failed');
    }
  }
  return moved;
}

async function undo(target: pg.Client): Promise<void> {
  await target.query('begin');
  await releaseRun(target, AREA);
  for (const table of ['projects', 'lead_activities'])
    await target.query(
      `delete from ${table} where id in (select new_id from legacy_import.id_map where area=$1 and new_table=$2)`,
      [AREA, table],
    );
  await target.query('delete from legacy_import.id_map where area=$1', [AREA]);
  await target.query('commit');
  process.stdout.write(
    'Undo: removed imported projects (tasks, team, facts, history) and lead notes.\n',
  );
}

async function close(...clients: pg.Client[]) {
  for (const c of clients) await c.end();
}

void main();
