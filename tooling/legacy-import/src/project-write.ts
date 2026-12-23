// Step 16 writer: one old project → one new project with its team, manager term, tasks,
// dependencies, report facts and history. On a re-run the imported project is removed and
// written again with the same id and number, so the script is safe to repeat.
import type pg from 'pg';
import { writeFacts } from './project-facts.js';
import { doneTaskNote, movedNote, openTaskNote, stepsNote } from './project-notes.js';
import { assignee, managerOf, teamOf } from './project-people.js';
import {
  capturesFor,
  closeOpen,
  type Facts,
  indiaDay,
  openStatus,
  type Planned,
  planTasks,
  type Row,
  type Template,
} from './project-steps.js';
import { one, remember } from './shared.js';

export const AREA = 'projects';

export interface Person {
  readonly active: boolean;
  readonly roles: ReadonlySet<string>;
}

export interface ProjectCtx {
  readonly target: pg.Client;
  readonly library: readonly Template[];
  readonly users: Map<string, string>;
  readonly people: Map<string, Person>;
  readonly quotations: Map<string, string>;
  readonly msedcl: string;
  readonly defaultManager: string;
  /** Locks Aadhaar numbers: the key of the app on the target. */
  readonly key: string;
  readonly switchDay: string;
  readonly stepName: (t: Row) => string;
  readonly stepCode: (t: Row) => string;
  readonly oldName: (id: unknown) => string | undefined;
}

export interface Input {
  readonly project: Row;
  readonly projectId: string | undefined;
  readonly code: string;
  readonly tasks: readonly Row[];
  readonly team: readonly Row[];
  readonly loan: boolean;
  readonly lender: string | null;
  readonly weeks: number;
}

const TYPE: Readonly<Record<string, string>> = {
  individual: 'residential',
  society: 'society',
  commercial: 'commercial',
};

/** Writes one project; returns its id, its team and each old task's new task. */
export async function writeProject(ctx: ProjectCtx, input: Input) {
  const { target } = ctx;
  const p = input.project;
  const quotationId = ctx.quotations.get(String(p.quote_id));
  if (!quotationId) throw new Error('accepted quotation not imported in Step 15');
  const q = one(
    (await target.query<Row>('select * from quotations where id=$1', [quotationId])).rows,
    'the quotation',
  );
  if (input.projectId) await target.query('delete from projects where id=$1', [input.projectId]);
  const facts: Facts = {
    projectType: TYPE[String(q.subsidy_category)] ?? 'residential',
    discomCode: 'MSEDCL',
    loan: input.loan,
    battery: q.battery_product_id !== null,
    groundMount: q.structure_type === 'ground_mount',
    subsidy: Number(q.subsidy_paise) > 0,
    nameChange: false,
  };
  const team = teamOf(ctx, input.team);
  const manager = managerOf(ctx, input.team);
  const start = String(p.start_date ?? indiaDay(p.created_at as Date));
  const finish = p.end_date ? String(p.end_date) : addWeeks(start, input.weeks);
  const plan = planTasks(ctx.library, facts, input.tasks, ctx.stepCode, ctx.switchDay);
  if (p.status !== 'active')
    closeOpen(plan, (p.cancelled_at ?? p.settled_at ?? p.updated_at) as Date);
  const survey = plan.find((x) => x.template.key.startsWith('site_survey') && x.done);
  const id = one(
    (
      await target.query<{ id: string }>(
        `insert into projects (id, code, name, customer_id, property_id, quotation_id, type, discom_id,
           capacity_wp, status, current_stage, loan, lender_name, loan_paise, battery, ground_mount,
           subsidy, name_change, manager_user_id, start_date, target_finish_date, budget_status,
           budget_locked_at, created_at)
         select coalesce($1::uuid, gen_random_uuid()), $2,
           case when pr.label is not null and pr.label <> 'Home' then c.name || ' · ' || pr.label
             else c.name end,
           c.id, pr.id, q.id, $3::project_type, $4, q.capacity_wp, $5::project_status,
           $6::epc_stage, $7, $8, 0, $9, $10, $11, false, $12, $13, $14, $15, $16, $17
         from quotations q join customers c on c.id = q.customer_id
           join properties pr on pr.id = q.property_id where q.id = $18 returning id`,
        [
          input.projectId ?? null,
          input.code,
          facts.projectType,
          ctx.msedcl,
          p.status,
          stageOf(plan),
          facts.loan,
          facts.loan ? input.lender : null,
          facts.battery,
          facts.groundMount,
          facts.subsidy,
          manager,
          start,
          finish,
          survey ? 'locked' : 'awaiting_survey',
          survey?.completedAt ?? null,
          p.created_at,
          quotationId,
        ],
      )
    ).rows,
    'the new project',
  ).id;
  await remember(target, AREA, 'projects', String(p.id), 'projects', id);
  await target.query('update properties set discom_id = $2 where id = $1 and discom_id is null', [
    q.property_id,
    ctx.msedcl,
  ]);
  await target.query(
    'insert into project_manager_terms (project_id, user_id, started_at) values ($1,$2,$3)',
    [id, manager, p.created_at],
  );
  for (const userId of team)
    await target.query('insert into project_team_members (project_id, user_id) values ($1,$2)', [
      id,
      userId,
    ]);
  const taskIds = await writeTasks(ctx, id, plan, facts, team);
  await writeFacts(target, id, q, start, p.report_facts, ctx.key);
  const note = (message: string) =>
    target.query(
      `insert into project_activities (project_id, kind, message, created_at) values ($1,$2,$3,$4)`,
      [id, 'update', message, p.created_at],
    );
  await note(movedNote(p, ctx.oldName(p.created_by)));
  if (input.tasks.length) await note(stepsNote(input.tasks, ctx.stepName, ctx.oldName));
  return { id, team, taskIds, plan };
}

const addWeeks = (d: string, w: number) =>
  new Date(Date.parse(`${d}T00:00:00Z`) + w * 7 * 86_400_000).toISOString().slice(0, 10);

/** The first stage with open work; with none left, the last stage the project has. */
function stageOf(plan: readonly Planned[]): string {
  const order = [
    'survey',
    'design',
    'material',
    'installation',
    'commissioning',
    'net_metering',
    'subsidy',
  ];
  const open = new Set(plan.filter((x) => !x.done).map((x) => x.template.stage));
  const have = new Set(plan.map((x) => x.template.stage));
  return (
    order.find((s) => open.has(s)) ?? [...order].reverse().find((s) => have.has(s)) ?? 'survey'
  );
}

async function writeTasks(
  ctx: ProjectCtx,
  projectId: string,
  plan: readonly Planned[],
  facts: Facts,
  team: readonly string[],
) {
  const ids = new Map<string, string>();
  const byOld = new Map<string, string>();
  const load = new Map<string, number>();
  for (const p of plan) {
    const t = p.template;
    const first = p.old[0];
    const doer =
      p.how === 'mapped' ? (ctx.users.get(String(first?.assigned_to_user_id)) ?? null) : null;
    // A done task shows who did it in the old app; an open one gets its person (Q10).
    const who = p.done ? doer : assignee(ctx, p, team, load);
    const propose = !p.done && t.confirm_assignee;
    const status = p.done ? 'completed' : openStatus(p, plan);
    const since = first?.updated_at ?? null;
    const note = p.done
      ? doneTaskNote(p.how, p.old, ctx.stepName)
      : openTaskNote(p.old, ctx.stepName);
    const { rows } = await ctx.target.query<{ id: string }>(
      `insert into project_tasks (project_id, template_key, title, description, stage, role_key,
         assignee_user_id, proposed_user_id, status, waiting_party, start_date, due_date, started_at,
         waiting_since, completed_at, completed_by_user_id, customer_visible, notify_customer,
         approval, reviewer, evidence, captures, checklist, on_complete, reports, note, position)
       values ($1,$2,$3,$4,$5::epc_stage,$6,$7,$8,$9::task_status,$10::waiting_party,$11,$12,$13,$14,
         $15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27) returning id`,
      [
        projectId,
        t.key,
        t.title,
        t.description,
        t.stage,
        t.role_key,
        propose ? null : who,
        propose ? who : null,
        status,
        t.waiting_party,
        p.startDate,
        p.dueDate,
        status === 'in_progress' ? since : null,
        status === 'waiting' ? since : null,
        p.completedAt,
        doer,
        t.customer_visible,
        t.notify_customer,
        t.approval,
        t.reviewer,
        t.evidence,
        capturesFor(t, facts),
        t.checklist === null ? null : JSON.stringify(t.checklist),
        t.on_complete,
        t.reports,
        note,
        p.position,
      ],
    );
    const taskId = one(rows, 'a new task').id;
    ids.set(t.key, taskId);
    for (const old of p.old) byOld.set(String(old.id), taskId);
  }
  for (const p of plan)
    for (const key of p.dependsOn)
      await ctx.target.query(
        'insert into task_dependencies (task_id, depends_on_task_id) values ($1,$2)',
        [ids.get(p.template.key), ids.get(key)],
      );
  return byOld;
}
