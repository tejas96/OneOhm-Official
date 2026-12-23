import type { LeadListFilter, LeadPage, LeadTemperature } from '@oneohm/api-contracts';
import { type DatabaseExecutor, leads } from '@oneohm/database';
import { todayIn } from '@oneohm/shared';
import { and, eq, notInArray, type SQL, sql } from 'drizzle-orm';
import type { Actor } from '../../common/auth/actor';
import { offsetOf, pageFrom, searchWords } from '../../common/paging';
import { matchWords } from '../../common/search-match';
import { leadsInGroup } from '../crm/customer-group-read';
import { presentLeads } from '../crm/lead-present';
import {
  dueNow,
  dueToday,
  followUpOrder,
  leadVisibility,
  needsFollowUp,
  unownedLeads,
} from '../crm/lead-read';

const open = notInArray(leads.stage, ['won', 'lost']);

function filterOf(db: DatabaseExecutor, filter: LeadListFilter, today: string): SQL | undefined {
  if (filter === 'all') return undefined;
  if (filter === 'open') return needsFollowUp(today);
  if (filter === 'today') return dueToday(today);
  if (filter === 'due') return dueNow(today);
  if (filter === 'unowned') return unownedLeads(db);
  return eq(leads.stage, filter);
}

/**
 * One page of the leads the person may see (resellers and owners only their own), next
 * follow-up first (today's, then the missed ones), with the late and today counts of every match for the figures.
 */
export async function leadPage(
  db: DatabaseExecutor,
  actor: Actor,
  query: {
    filter: LeadListFilter;
    q?: string | undefined;
    temperature?: LeadTemperature | undefined;
    wantsLoan?: 'true' | undefined;
    groupId?: string | undefined;
    limit: number;
    cursor?: string | undefined;
  },
): Promise<LeadPage> {
  const today = todayIn();
  const where = and(
    leadVisibility(actor),
    filterOf(db, query.filter, today),
    query.temperature ? eq(leads.temperature, query.temperature) : undefined,
    query.wantsLoan ? eq(leads.wantsLoan, true) : undefined,
    query.groupId ? leadsInGroup(db, query.groupId) : undefined,
    matchWords(searchWords(query.q), {
      text: [leads.name, leads.city, leads.email],
      phones: [leads.phoneE164],
    }),
  );
  const offset = offsetOf(query);
  const [rows, [counts]] = await Promise.all([
    db
      .select()
      .from(leads)
      .where(where)
      .orderBy(...followUpOrder(today))
      .limit(query.limit)
      .offset(offset),
    db
      .select({
        total: sql<number>`count(*)::int`,
        overdue: sql<number>`(count(*) filter (where ${open} and ${leads.nextActionOn} < ${today}))::int`,
        dueToday: sql<number>`(count(*) filter (where ${dueToday(today)}))::int`,
      })
      .from(leads)
      .where(where),
  ]);
  const total = counts?.total ?? 0;
  return {
    ...pageFrom(await presentLeads(db, rows), total, offset, query.limit),
    overdue: counts?.overdue ?? 0,
    dueToday: counts?.dueToday ?? 0,
  };
}
