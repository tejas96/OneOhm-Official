import type { CommandCenter } from '@oneohm/api-contracts';
import { type Database, leads, projects, projectTasks, quotations } from '@oneohm/database';
import { addDays, daysBetween } from '@oneohm/shared';
import { and, eq, gte, isNotNull, ne, sql } from 'drizzle-orm';
import { businessDate } from './business-days';
import { type CenterScope, indiaStart } from './command-center-scope';

/** Systems switched on in the period, and those due to be in the coming week. */
export async function installed(
  db: Database,
  scope: CenterScope,
): Promise<CommandCenter['installed']> {
  const commissioning = and(eq(projectTasks.templateKey, 'testing_commissioning'), scope.filters);
  const done = await db
    .select({ capacityWp: projects.capacityWp, type: projects.type })
    .from(projectTasks)
    .innerJoin(projects, eq(projects.id, projectTasks.projectId))
    .where(
      and(
        commissioning,
        eq(projectTasks.status, 'completed'),
        gte(projectTasks.completedAt, indiaStart(scope.start)),
      ),
    );
  const due = await db
    .select({ id: projectTasks.id })
    .from(projectTasks)
    .innerJoin(projects, eq(projects.id, projectTasks.projectId))
    .where(
      and(
        commissioning,
        ne(projectTasks.status, 'completed'),
        sql`${projectTasks.dueDate} <= ${addDays(scope.today, scope.settings.dueSoonDays)}`,
      ),
    );
  const ofType = (type: string) => done.filter((row) => row.type === type).length;
  return {
    wattsPeak: done.reduce((sum, row) => sum + row.capacityWp, 0),
    commissioned: done.length,
    dueThisWeek: due.length,
    byType: {
      residential: ofType('residential'),
      society: ofType('society'),
      commercial: ofType('commercial'),
    },
  };
}

/** Days tasks on the projects in view have spent waiting, by who they waited on. */
export async function waitingDays(
  db: Database,
  scope: CenterScope,
): Promise<CommandCenter['waitingDays']> {
  const rows = await db
    .select({
      party: projectTasks.waitingParty,
      since: projectTasks.waitingSince,
      status: projectTasks.status,
      completedAt: projectTasks.completedAt,
    })
    .from(projectTasks)
    .innerJoin(projects, eq(projects.id, projectTasks.projectId))
    .where(and(scope.projects, isNotNull(projectTasks.waitingSince)));
  const days = { internal: 0, customer: 0, bank: 0, discom: 0 };
  for (const row of rows) {
    if (!row.since) continue;
    const end =
      row.status === 'completed' && row.completedAt ? businessDate(row.completedAt) : scope.today;
    days[row.party] += Math.max(0, daysBetween(businessDate(row.since), end));
  }
  return days;
}

/**
 * Quotations that took this step in the period. A revision is the same order, so its number
 * counts once, on its first time, exactly as the Sales report counts it (QA A-71).
 */
function orders(
  db: Database,
  step: typeof quotations.sentAt | typeof quotations.acceptedAt,
  since: Date,
) {
  return db
    .select({ number: quotations.number })
    .from(quotations)
    .groupBy(quotations.number)
    .having(sql`min(${step}) >= ${since.toISOString()}::timestamptz`);
}

/** Sales in the period: new leads, how far they got, quotations sent and accepted. */
export async function pipeline(
  db: Database,
  scope: CenterScope,
): Promise<CommandCenter['pipeline']> {
  const since = indiaStart(scope.start);
  const [leadRows, sent, accepted] = await Promise.all([
    db.select({ stage: leads.stage }).from(leads).where(gte(leads.createdAt, since)),
    orders(db, quotations.sentAt, since),
    orders(db, quotations.acceptedAt, since),
  ]);
  return {
    leads: leadRows.length,
    surveys: leadRows.filter((row) => ['survey_scheduled', 'quoted', 'won'].includes(row.stage))
      .length,
    quotations: sent.length,
    accepted: accepted.length,
  };
}
