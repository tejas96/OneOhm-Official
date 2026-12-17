// Step 16 task plan: an old project's tasks → the new app's task list (owner Q2, Q8–Q10, Q15).
// Pure: no database. A new task is done on its old date when its matching old step(s) are
// done; a new task with no done match is done when a later task (one that waits on it) is
// done; open tasks are scheduled from switch day.
export type Row = Record<string, unknown>;

export interface Template {
  readonly key: string;
  readonly title: string;
  readonly description: string | null;
  readonly stage: string;
  readonly role_key: string;
  readonly offset_days: number;
  readonly duration_days: number;
  readonly depends_on: string[];
  readonly conditions: Record<string, unknown> | null;
  readonly waiting_party: string;
  readonly customer_visible: boolean;
  readonly notify_customer: boolean;
  readonly approval: boolean;
  readonly evidence: string[];
  readonly captures: string[];
  readonly on_complete: string | null;
  readonly reports: string[];
  readonly checklist: unknown;
  readonly reviewer: string;
  readonly confirm_assignee: boolean;
}

export interface Facts {
  readonly projectType: string;
  readonly discomCode: string;
  readonly loan: boolean;
  readonly battery: boolean;
  readonly groundMount: boolean;
  readonly subsidy: boolean;
  readonly nameChange: boolean;
}

/** Old step code → new task key. `SURVEY` is whichever site survey the project has. */
export const STEP_MAP: Readonly<Record<string, string>> = {
  'DES-001': 'SURVEY',
  'DES-002': 'system_design',
  'DES-003': 'system_design',
  'LIA-004': 'discom_application',
  'LIA-003': 'discom_sanction',
  'LIA-007': 'generation_meter_test',
  'LOAN-001': 'loan_documents',
  'LOAN-003': 'loan_submission',
  'LOAN-005': 'loan_approval',
  'LOAN-007': 'loan_disbursement_claim',
  'STORE-005': 'dispatch_material',
  'EXEC-001': 'structure_installation',
  'EXEC-002': 'structure_installation',
  'EXEC-005': 'panel_installation',
  'EXEC-004': 'inverter_installation',
  'EXEC-003': 'earthing_protection',
  'EXEC-007': 'installation_complete',
  'LIA-09': 'dcr_undertaking',
  'EXE-012': 'testing_commissioning',
  'EXE-010': 'install_generation_meter',
  'EXE-008': 'discom_inspection',
  'EXE-0011': 'net_meter_installation',
  'LIA-015': 'handover',
  'LIA-014': 'subsidy_application',
  'LIA-016': 'subsidy_release',
};

/** The task library's own rule (packages/domain task-template.ts appliesTo). */
export function applies(t: Template, f: Facts): boolean {
  const c = (t.conditions ?? {}) as Record<string, unknown>;
  const types = c.projectTypes as string[] | undefined;
  const discoms = c.discomCodes as string[] | undefined;
  if (types && !types.includes(f.projectType)) return false;
  if (discoms && !discoms.includes(f.discomCode)) return false;
  const flags = ['loan', 'battery', 'groundMount', 'subsidy', 'nameChange'] as const;
  return flags.every((k) => c[k] === undefined || c[k] === f[k]);
}

/** A capture that does not fit the site is left out (domain factApplies). */
export const capturesFor = (t: Template, f: Facts) =>
  t.captures.filter(
    (k) =>
      !(k === 'site_floors' && f.groundMount) &&
      !(k === 'consumer_aadhaar_number' && f.projectType !== 'residential'),
  );

const day = (v: Date) => new Date(v.getTime() + 330 * 60_000).toISOString().slice(0, 10);
export const indiaDay = day;
const addDays = (d: string, n: number) =>
  new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

export interface Planned {
  readonly template: Template;
  readonly position: number;
  readonly dependsOn: string[];
  /** Old live tasks matched to this one. */
  readonly old: Row[];
  done: boolean;
  /** `mapped`: its old step was done; `later`: a task after it was done. */
  how: 'mapped' | 'later' | 'closed' | null;
  completedAt: Date | null;
  startDate: string;
  dueDate: string;
}

/** Builds the project's task list and decides done / open with dates. */
export function planTasks(
  library: readonly Template[],
  facts: Facts,
  oldTasks: readonly Row[],
  codeOf: (t: Row) => string,
  switchDay: string,
): Planned[] {
  const included = library.filter((t) => applies(t, facts));
  const keys = new Set(included.map((t) => t.key));
  const survey = included.find((t) => t.key.startsWith('site_survey'))?.key;
  const byKey = new Map<string, Row[]>();
  for (const task of oldTasks) {
    let key = STEP_MAP[codeOf(task)];
    if (key === 'SURVEY') key = survey;
    if (!key || !keys.has(key)) continue;
    byKey.set(key, [...(byKey.get(key) ?? []), task]);
  }
  const plan: Planned[] = included.map((template, position) => {
    const old = byKey.get(template.key) ?? [];
    const done = old.length > 0 && old.every((t) => t.status === 'done');
    const stamps = old.map((t) => (t.completed_at ?? t.updated_at) as Date);
    const completedAt = done ? new Date(Math.max(...stamps.map((s) => s.getTime()))) : null;
    return {
      template,
      position,
      dependsOn: template.depends_on.filter((k) => keys.has(k)),
      old,
      done,
      how: done ? 'mapped' : null,
      completedAt,
      startDate: '',
      dueDate: '',
    };
  });
  // Q9: from the end back, a task is done when one that waits on it is done.
  for (const p of [...plan].reverse()) {
    if (p.done) continue;
    const after = plan.filter((x) => x.done && x.dependsOn.includes(p.template.key));
    if (after.length === 0) continue;
    p.done = true;
    p.how = 'later';
    p.completedAt = new Date(Math.min(...after.map((x) => (x.completedAt as Date).getTime())));
  }
  schedule(plan, switchDay);
  return plan;
}

/** Done: the old dates. Open (Q8): from switch day, after the open tasks it waits on. */
function schedule(plan: Planned[], switchDay: string) {
  const due = new Map<string, string>();
  for (const p of plan) {
    if (p.done && p.completedAt) {
      const doneDay = day(p.completedAt);
      const first = p.old[0];
      const oldStart = p.how === 'mapped' ? (first?.start_date as string | null) : null;
      const oldEnd = p.how === 'mapped' ? (first?.end_date as string | null) : null;
      p.startDate = oldStart && oldStart <= doneDay ? oldStart : doneDay;
      p.dueDate = oldEnd && oldEnd >= p.startDate ? oldEnd : doneDay;
      continue;
    }
    let start = addDays(switchDay, p.template.offset_days);
    for (const key of p.dependsOn) {
      const d = due.get(key);
      if (d && d > start) start = d;
    }
    p.startDate = start;
    p.dueDate = addDays(start, p.template.duration_days);
    due.set(p.template.key, p.dueDate);
  }
}

/**
 * A cancelled or completed old project has no live work: its open tasks are closed on the
 * day it ended, so nobody is reminded of them. Each says so in its note.
 */
export function closeOpen(plan: Planned[], endedAt: Date) {
  const endDay = day(endedAt);
  for (const p of plan) {
    if (p.done) continue;
    p.done = true;
    p.how = 'closed';
    p.completedAt = endedAt;
    if (p.startDate > endDay) p.startDate = endDay;
    p.dueDate = endDay < p.startDate ? p.startDate : endDay;
  }
}

/** Open task status: old in progress / blocked kept; else ready when nothing open blocks it. */
export function openStatus(p: Planned, plan: readonly Planned[]): string {
  if (p.old.some((t) => t.status === 'in_progress')) return 'in_progress';
  if (p.old.some((t) => t.status === 'blocked')) return 'waiting';
  const blocked = p.dependsOn.some((k) => !plan.find((x) => x.template.key === k)?.done);
  return blocked ? 'pending' : 'ready';
}
