import type { LeadDetail, LeadEstimate, LeadQuotation } from '@oneohm/api-contracts';
import {
  type DatabaseExecutor,
  leadActivities,
  leadCampaigns,
  leadEstimates,
  leads,
  marketingCampaigns,
  priceCutWaitsOn,
  quotations,
  users,
} from '@oneohm/database';
import { adPlaceOf } from '@oneohm/domain';
import {
  and,
  asc,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  lte,
  ne,
  notInArray,
  or,
  type SQL,
  sql,
} from 'drizzle-orm';
import { type Actor, can } from '../../common/auth/actor';
import { forbidden, notFound } from '../../common/http/errors';
import { userRefOf } from '../../common/photo-url';
import { quotationScope } from '../quotations/quotation-access';
import { hotFirst } from './lead-interest';
import { leadNoteWords } from './lead-note-words';
import { presentLeads } from './lead-present';

/** Staff with `leads.view_all` see every lead; others see the leads they own or brought. */
export function leadVisibility(actor: Actor): SQL {
  if (can(actor, 'leads.view_all')) return eq(leads.id, leads.id);
  if (!can(actor, 'leads.view_own') && !can(actor, 'leads.manage')) throw forbidden();
  return (
    or(eq(leads.ownerUserId, actor.userId), eq(leads.resellerUserId, actor.userId)) ??
    eq(leads.ownerUserId, actor.userId)
  );
}

/**
 * Resellers never see staff-only entries (PRD 4.8): they see their own entries, stage
 * moves and follow-ups, and what staff chose to share.
 */
function activityScope(actor: Actor, leadId: string): SQL | undefined {
  const lead = eq(leadActivities.leadId, leadId);
  if (actor.kind !== 'reseller') return lead;
  return and(lead, or(eq(leadActivities.internal, false), eq(leadActivities.userId, actor.userId)));
}

/** Open leads, and lost leads whose revisit day has come (the owner's follow-ups). */
export function needsFollowUp(today: string): SQL {
  const open = notInArray(leads.stage, ['won', 'lost']);
  return or(open, and(eq(leads.stage, 'lost'), lte(leads.revisitOn, today))) ?? open;
}

/**
 * The day a lead is next worked on: its follow-up day; for a lost lead its revisit day,
 * which is today from the moment it comes; none once it is won.
 */
const followUpDay = (today: string) => sql`(case ${leads.stage}
  when 'won' then null
  when 'lost' then case when ${leads.revisitOn} <= ${today}::date then ${today}::date
    else ${leads.revisitOn} end
  else ${leads.nextActionOn} end)`;

/** Leads to follow up today or late, with the lost ones whose revisit day has come. */
export const dueNow = (today: string): SQL => sql`${followUpDay(today)} <= ${today}::date`;

/** The follow-ups of today only. */
export const dueToday = (today: string): SQL => sql`${followUpDay(today)} = ${today}::date`;

/** The order of `compareFollowUpDays`, then by time, hot leads and the newest. */
export function followUpOrder(today: string): SQL[] {
  const day = followUpDay(today);
  return [
    sql`case when ${day} = ${today}::date then 0 when ${day} < ${today}::date then 1
      when ${day} is null then 3 else 2 end`,
    sql`case when ${day} < ${today}::date then ${day} end desc nulls last`,
    asc(day),
    asc(leads.nextActionTime),
    hotFirst,
    desc(leads.createdAt),
    asc(leads.id),
  ];
}

/** Open leads with no owner, or an owner who has left (status inactive). */
export function unownedLeads(db: DatabaseExecutor): SQL {
  const gone = db.select({ id: users.id }).from(users).where(ne(users.status, 'active'));
  const open = notInArray(leads.stage, ['won', 'lost']);
  return and(open, or(isNull(leads.ownerUserId), inArray(leads.ownerUserId, gone))) ?? open;
}

/** Throws 403 for people with no lead access, and 404 for a lead they may not see. */
export async function assertLeadVisible(
  db: DatabaseExecutor,
  actor: Actor,
  id: string,
): Promise<void> {
  const [row] = await db
    .select({ id: leads.id })
    .from(leads)
    .where(and(eq(leads.id, id), leadVisibility(actor)))
    .limit(1);
  if (!row) throw notFound('That lead');
}

/** One lead with its history and the quotations made for it, as the actor may see them. */
export async function readLeadDetail(
  db: DatabaseExecutor,
  actor: Actor,
  id: string,
): Promise<LeadDetail> {
  const [row] = await db
    .select()
    .from(leads)
    .where(and(eq(leads.id, id), leadVisibility(actor)))
    .limit(1);
  if (!row) throw notFound('That lead');
  const [lead] = await presentLeads(db, [row], can(actor, 'customers.view'));
  if (!lead) throw notFound('That lead');
  const activityRows = await db
    .select({
      activity: leadActivities,
      userName: users.fullName,
      userAvatar: users.avatarDocumentId,
    })
    .from(leadActivities)
    .leftJoin(users, eq(users.id, leadActivities.userId))
    .where(activityScope(actor, id))
    .orderBy(desc(leadActivities.createdAt));
  return {
    ...lead,
    attribution: await attributionOf(db, row),
    latestEstimate: await latestEstimateOf(db, id),
    activities: activityRows.map(({ activity, userName, userAvatar }) => ({
      id: activity.id,
      kind: activity.kind,
      note: leadNoteWords(activity.note),
      user: activity.userId && userName ? userRefOf(activity.userId, userName, userAvatar) : null,
      internal: activity.internal,
      createdAt: activity.createdAt.toISOString(),
    })),
    quotations: await leadQuotations(db, actor, id),
    fromReseller: row.resellerUserId !== null,
  };
}

/** The newest estimate the bot sent the lead, with the staff route to its PDF. */
async function latestEstimateOf(
  db: DatabaseExecutor,
  leadId: string,
): Promise<LeadEstimate | null> {
  const [row] = await db
    .select()
    .from(leadEstimates)
    // The bot only stores priced rows, but a row without a size is never shown as an estimate.
    .where(and(eq(leadEstimates.leadId, leadId), isNotNull(leadEstimates.capacityWp)))
    .orderBy(desc(leadEstimates.createdAt))
    .limit(1);
  if (!row) return null;
  return {
    id: row.id,
    capacityWp: row.capacityWp as number,
    totalPaise: Number(row.totalPaise),
    effectivePaise: Number(row.effectivePaise),
    monthlySavingPaise: Number(row.monthlySavingPaise),
    paybackYears: Number(row.paybackYears),
    createdAt: row.createdAt.toISOString(),
    pdfUrl: `/leads/${leadId}/estimates/${row.id}/pdf`,
  };
}

/** Quotations saved for the lead, newest first, within what the actor may see. */
async function leadQuotations(
  db: DatabaseExecutor,
  actor: Actor,
  leadId: string,
): Promise<LeadQuotation[]> {
  const rows = await db
    .select()
    .from(quotations)
    .where(and(eq(quotations.leadId, leadId), quotationScope(actor)))
    .orderBy(desc(quotations.createdAt));
  return rows.map((row) => ({
    id: row.id,
    number: row.number,
    revision: row.revision,
    status: row.status,
    capacityWp: row.capacityWp,
    effectivePaise: row.effectivePaise,
    discountPendingApproval: priceCutWaitsOn(row),
    createdAt: row.createdAt.toISOString(),
    notes: row.notes,
  }));
}

/** The lead's first-touch attribution, with the campaign's name when its code is listed. */
async function attributionOf(
  db: DatabaseExecutor,
  row: typeof leads.$inferSelect,
): Promise<LeadDetail['attribution']> {
  const [campaign] = row.campaignCode
    ? await db
        .select({ name: leadCampaigns.name, marketingId: marketingCampaigns.id })
        .from(leadCampaigns)
        .leftJoin(marketingCampaigns, eq(marketingCampaigns.code, leadCampaigns.code))
        .where(eq(leadCampaigns.code, row.campaignCode))
        .limit(1)
    : [];
  return {
    campaignCode: row.campaignCode,
    campaignName: campaign?.name ?? null,
    adId: row.adId,
    adHeadline: row.adHeadline,
    adSourceUrl: row.adSourceUrl,
    utmSource: row.utmSource,
    utmMedium: row.utmMedium,
    utmCampaign: row.utmCampaign,
    landingPage: row.landingPage,
    marketingCampaignId: campaign?.marketingId ?? null,
    adPlace: adPlaceOf(row),
  };
}
