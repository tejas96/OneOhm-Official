// Step 16 texts and facts: the project's report facts (as the new app sets them at creation,
// then the old app's own values) and the history notes (owner Q3, Q6, Q14, Q15).
import { indiaDay, type Row } from './project-steps.js';

/** Old fact keys the new app works out itself (company profile or the project). */
export const DERIVED_FACTS = new Set([
  'signatory_name',
  'signatory_phone',
  'signatory_email',
  'signatory_designation',
  're_source',
  're_arrangement_type',
  'project_model',
  'capacity_type',
]);

const MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
const pad = (n: number) => String(n).padStart(2, '0');

/** "11 April 2026", "23-May-2026", "21 /5/26", "27-05-2026", "2026-05-30" → YYYY-MM-DD; else the text. */
export function isoDate(raw: string): string {
  const text = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  const named = /^(\d{1,2})[\s-]+([a-z]{3})[a-z]*\.?[\s,-]+(\d{4})$/i.exec(text);
  if (named) {
    const m = MONTHS.indexOf(String(named[2]).toLowerCase()) + 1;
    if (m > 0) return `${named[3]}-${pad(m)}-${pad(Number(named[1]))}`;
  }
  const parts = /^(\d{1,2})\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*(\d{2}|\d{4})$/.exec(text);
  if (parts) {
    const y = String(parts[3]).length === 2 ? `20${parts[3]}` : String(parts[3]);
    const [d, m] = [Number(parts[1]), Number(parts[2])];
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) return `${y}-${pad(m)}-${pad(d)}`;
  }
  return text;
}

/** The old app's report facts that the new app keeps (Q14: the extra ones were added). */
export function oldFacts(reportFacts: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!reportFacts || typeof reportFacts !== 'object') return out;
  for (const [key, value] of Object.entries(reportFacts as Record<string, unknown>)) {
    if (DERIVED_FACTS.has(key) || value === null || value === undefined) continue;
    const text = (typeof value === 'string' ? value : JSON.stringify(value)).trim();
    if (!text || text === '-') continue;
    out[key] = key.endsWith('_date') ? isoDate(text) : text;
  }
  return out;
}

const SHORT = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
/** "29 May 2026" in India, from a moment or a YYYY-MM-DD date. */
const when = (v: unknown): string => {
  const iso = v instanceof Date ? indiaDay(v) : v ? String(v) : '';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${Number(m[3])} ${SHORT[Number(m[2]) - 1]} ${m[1]}` : iso;
};

/** "Moved from the old app" line, with the old number (Q4) and who made it. */
export function movedNote(p: Row, by: string | undefined): string {
  const made = when(p.created_at);
  const bits = [`Moved from the old app. Old number ${String(p.project_number)}.`];
  bits.push(`Made on ${made}${by ? ` by ${by}` : ''}.`);
  if (p.status === 'cancelled') {
    const reason = [p.cancel_reason, p.loss_reason].filter(Boolean).join(' · ');
    bits.push(`Cancelled on ${when(p.cancelled_at)}${reason ? `: ${reason}` : ''}.`);
  }
  return bits.join(' ');
}

/** Q15: every old step, done or not, with date and person, so nothing is lost. */
export function stepsNote(
  tasks: readonly Row[],
  stepName: (t: Row) => string,
  person: (id: unknown) => string | undefined,
): string {
  const lines = tasks.map((t) => {
    const who = person(t.assigned_to_user_id);
    const state =
      t.status === 'done'
        ? `done ${when(t.completed_at ?? t.updated_at)}`
        : t.status === 'backlog'
          ? 'not started'
          : String(t.status).replace('_', ' ');
    return `• ${stepName(t)}: ${state}${who ? ` (${who})` : ''}`;
  });
  return `Old app steps (${tasks.length}):\n${lines.join('\n')}`;
}

const CR_TYPES: Readonly<Record<string, string>> = {
  consumer_name_change: 'Consumer name change',
  name_spelling_correction: 'Name spelling correction',
  load_change: 'Load change',
  new_connection: 'New connection',
  property_type_change: 'Property type change',
  new_ev_meter: 'New EV meter',
};

/** Q6: one old DISCOM change request as a history line; the team raises a new one if needed. */
export function changeRequestNote(cr: Row, by: string | undefined): string {
  const type = CR_TYPES[String(cr.type)] ?? String(cr.type);
  const parts: [string, unknown, string][] = [
    ['new name', cr.newName, ''],
    ['corrected name', cr.correctedName, ''],
    ['new load', cr.newSanctionedLoad, ' kW'],
    ['new property type', cr.newPropertyType, ''],
    ['phase', cr.phase, ''],
  ];
  const value = parts
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([label, v, unit]) => `${label} ${String(v).replace(/_/g, ' ')}${unit}`);
  const status = cr.status === 'converted' ? 'worked as an old task' : String(cr.status);
  const bits = [`Old DISCOM change request: ${type} (${status}).`];
  if (value.length) bits.push(`Asked: ${value.join(', ')}.`);
  if (cr.note) bits.push(`Note: ${String(cr.note)}.`);
  if (by) bits.push(`Asked by ${by}.`);
  bits.push('Raise a change request in DISCOM if it is still needed.');
  return bits.join(' ');
}

/** The note on an open task: its old due date (Q8) and the old step it came from. */
export function openTaskNote(old: readonly Row[], stepName: (t: Row) => string): string | null {
  if (old.length === 0) return null;
  const due = old.map((t) => t.end_date).find(Boolean);
  const steps = old.map(stepName).join(', ');
  return `From the old app: ${steps}.${due ? ` Old due date ${when(due)}.` : ''}`;
}

/** The note on a done task: which old step closed it, or that a later one did (Q9). */
export function doneTaskNote(
  how: 'mapped' | 'later' | 'closed' | null,
  old: readonly Row[],
  stepName: (t: Row) => string,
): string {
  if (how === 'mapped') return `Done in the old app: ${old.map(stepName).join(', ')}.`;
  if (how === 'closed')
    return 'Closed on import: the project was already cancelled or completed in the old app.';
  return 'Marked done on import: a later step was done in the old app.';
}
