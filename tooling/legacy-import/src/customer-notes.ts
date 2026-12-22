// Step 14 text the new app keeps in lead notes and lead history (owner: "into notes",
// "old survey as one history entry"). No database access here.
import { consumerNumber } from './customer-map.js';
import { tidy } from './shared.js';

type Row = Record<string, unknown>;
/** Text as people read it: numbers from the database lose trailing zeros ("500.00" → "500"). */
const text = (value: unknown) => {
  if (typeof value === 'number') return String(value);
  if (typeof value !== 'string') return undefined;
  return /^\d+\.\d+$/.test(value.trim()) ? String(Number(value)) : tidy(value);
};
const day = (value: unknown) =>
  value instanceof Date
    ? value.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : undefined;

const line = (label: string, value: unknown) => {
  const t = text(value);
  return t ? `${label}: ${t}` : null;
};

/** A consumer number the new app would refuse; `number_taken` is set while importing the site. */
function oldNumberLine(site: Row | null): string | null {
  const raw = typeof site?.consumer_number === 'string' ? site.consumer_number : null;
  const { number, wrong } = consumerNumber(raw);
  if (number && site?.number_taken === true)
    return line('Consumer number (old, already on another site)', number);
  return line('Consumer number (old, check the bill)', wrong ?? undefined);
}

/** One notes block per lead: what the old app knew that has no field of its own. */
export function leadNotes(
  customer: Row,
  site: Row | null,
  ownerBefore: string | null = null,
): string | null {
  const lines = [
    text(site?.notes),
    text(site?.site_notes),
    line('Owner in the old app', ownerBefore),
    line('Old source', customer.lead_source),
    line('Referred by (old)', customer.referral_code),
    line('Old customer code', customer.customer_code),
    line('Old site code', site?.property_code),
    oldNumberLine(site),
    line('Current load (old)', site?.current_load),
    line('Meter number (old)', site?.meter_number),
    site?.re_arrangement_type === 'behind_the_meter' ? 'Behind the meter (no net metering)' : null,
    site && site.is_primary === false ? 'Not the customer’s main site (old app)' : null,
  ].filter(Boolean);
  return lines.length > 0 ? lines.join('\n') : null;
}

/** "Old survey: roof RCC, condition good, …" when the old site had any survey detail. */
export function surveyNote(site: Row): string | null {
  const data = (site.survey_data ?? {}) as Row;
  const parts = [
    line('roof', data.roofType),
    line('condition', data.roofCondition),
    line('orientation', data.roofOrientation),
    data.isMaterialUnloadingAreaSafe === undefined
      ? null
      : `unloading area safe: ${data.isMaterialUnloadingAreaSafe ? 'yes' : 'no'}`,
    line('roof area sq ft', site.available_roof_area_sqft),
    line('rooftop kW', site.rooftop_capacity_kw),
    line('ground kW', site.ground_capacity_kw),
    line('shading', site.shading_analysis ? JSON.stringify(site.shading_analysis) : undefined),
    line('notes', data.notes),
  ].filter(Boolean);
  const done =
    site.survey_done === true ? `done ${day(site.site_survey_completed_at) ?? ''}`.trim() : null;
  if (parts.length === 0 && !done) return null;
  return `Old survey${done ? ` (${done})` : ''}: ${parts.join(', ') || 'no details recorded'}`;
}

const KIND: Record<string, string> = {
  task: 'follow_up',
  reminder: 'follow_up',
  visit: 'visit',
  survey: 'visit',
  meeting: 'visit',
};
export const activityKind = (type: unknown) => KIND[String(type)] ?? 'note';

/** One old follow-up as a history line: what, outcome, notes, and when it was due. */
export function followupNote(f: Row): string {
  const status =
    f.status === 'completed' ? 'done' : f.status === 'cancelled' ? 'cancelled' : 'pending';
  return [
    text(f.subject) ?? 'Follow-up',
    line('Outcome', typeof f.outcome === 'string' ? f.outcome.replace(/_/g, ' ') : undefined),
    text(f.notes),
    `(${status}; due ${day(f.scheduled_at) ?? 'no date'})`,
  ]
    .filter(Boolean)
    .join(' · ');
}
