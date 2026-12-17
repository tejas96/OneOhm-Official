// Step 14 lead history: old follow-ups, the old site visit and the old survey, and each
// open lead's next follow-up (the latest pending one).
import { type Ctx, type Row, upsert } from './customer-import.js';
import { activityKind, followupNote, surveyNote } from './customer-notes.js';

const valid = (value: unknown) =>
  value instanceof Date && value.getFullYear() >= 2020 && value.getFullYear() <= 2030;
const when = (...values: unknown[]) => values.find(valid) ?? new Date();
/** India's calendar day of a moment. */
const indiaDay = (value: Date) =>
  new Date(value.getTime() + 330 * 60_000).toISOString().slice(0, 10);

/** Per site (or `c:<customer>` for a follow-up with no site): the latest pending follow-up. */
export function nextActions(followups: Row[]) {
  const next = new Map<string, { on: string; note: string; at: number }>();
  for (const f of followups) {
    if (f.status !== 'pending' || !valid(f.scheduled_at)) continue;
    const key = String(f.property_id ?? `c:${f.customer_id}`);
    const at = (f.scheduled_at as Date).getTime();
    const seen = next.get(key);
    if (!seen || at > seen.at) {
      const note = String(f.subject ?? 'Follow up')
        .trim()
        .slice(0, 300);
      next.set(key, { on: indiaDay(f.scheduled_at as Date), note, at });
    }
  }
  return new Map([...next].map(([k, v]) => [k, { on: v.on, note: v.note }]));
}

/**
 * With a follow-up: that line in the lead's history. Without one: the old site visit and the
 * old survey of `site`, each as one line. Returns the id of the last line written.
 */
export async function importHistory(
  ctx: Ctx,
  leadId: string,
  site: Row | null,
  followup?: Row,
): Promise<string | undefined> {
  if (followup) {
    return upsert(ctx, 'followups', followup.id, 'lead_activities', {
      lead_id: leadId,
      kind: activityKind(followup.type),
      note: followupNote(followup),
      user_id: ctx.users.get(String(followup.assigned_to_user_id ?? followup.created_by)) ?? null,
      created_at: when(followup.completed_at, followup.scheduled_at, followup.created_at),
    });
  }
  if (!site) return undefined;
  let last: string | undefined;
  if (site.site_visit_done === true) {
    last = await upsert(ctx, 'customer_properties:visit', site.id, 'lead_activities', {
      lead_id: leadId,
      kind: 'visit',
      note: 'Site visit done (old app)',
      user_id: ctx.users.get(String(site.site_visit_assignee)) ?? null,
      created_at: when(site.site_visit_completed_at, site.updated_at),
    });
  }
  const survey = surveyNote(site);
  if (survey) {
    last = await upsert(ctx, 'customer_properties:survey', site.id, 'lead_activities', {
      lead_id: leadId,
      kind: 'note',
      note: survey,
      user_id: ctx.users.get(String(site.site_survey_assignee)) ?? null,
      created_at: when(site.site_survey_completed_at, site.updated_at),
    });
  }
  return last;
}
