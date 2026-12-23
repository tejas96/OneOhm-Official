import type { AuditEntry } from '@oneohm/api-contracts';
import { valueText, type Words } from './audit-value';

type Data = AuditEntry['data'];

/** Short forms people write in capitals: "amc plan" reads "AMC plan". */
const CAPITALS = new Set(
  'amc sla gst gstin discom otp upi pdf dcr kyc utm tds sku hsn sac pan ifsc utr po'.split(' '),
);

const inCapitals = (word: string) => (CAPITALS.has(word.toLowerCase()) ? word.toUpperCase() : word);
const sentence = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);

/** "quotation.discount_approved" → "Quotation discount approved"; "amc_plan.created" → "AMC plan created". */
export function readableAction(action: string): string {
  return sentence(action.replace(/[._]/g, ' ').trim().split(/\s+/).map(inCapitals).join(' '));
}

/**
 * "taxRateBp" → "Tax rate"; the unit that ends the name is shown with the value instead.
 * "discountPaise" → "Discount"; "dcr" → "DCR".
 */
export function readableKey(key: string): string {
  const base = key
    .replace(/^(start|end)Min$/, '$1Time')
    .replace(/([a-z0-9])(Paise|Bp|Wp|Wh|W|M|Id)$/, '$1');
  const words = base
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_.]/g, ' ')
    .trim()
    .toLowerCase()
    .split(' ')
    .map(inCapitals)
    .join(' ');
  return sentence(words);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** One line of text can hold it: a value, or a list of values. */
const isSimple = (value: unknown): boolean =>
  Array.isArray(value) ? value.every((item) => typeof item !== 'object') : !isPlainObject(value);

const isBlank = (value: unknown) =>
  value === null || value === undefined || value === '' || (Array.isArray(value) && !value.length);

const RECORD_CODE = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i;

/** The code of another record says nothing to a reader; the sheet still has it. */
const isCode = (value: unknown): boolean =>
  Array.isArray(value) ? value.some(isCode) : typeof value === 'string' && RECORD_CODE.test(value);

/** The one-line summary the table shows under the action. */
export function summarise(data: Data, words?: Words): string {
  const { changes, details } = viewEntry(data, words);
  const raw = data ?? {};
  return [
    ...changes.map((change) => `${change.label}: ${change.from} → ${change.to}`),
    ...details
      .filter((row) => !row.block && !isBlank(raw[row.key]) && !isCode(raw[row.key]))
      .map((row) => `${row.label}: ${row.value}`),
  ].join(' · ');
}

export interface DetailRow {
  readonly key: string;
  readonly label: string;
  readonly value: string;
  /** Nested data, shown as a block instead of one line. */
  readonly block: boolean;
}

export interface ChangeRow {
  readonly key: string;
  readonly label: string;
  readonly from: string;
  readonly to: string;
}

export interface EntryView {
  readonly changes: readonly ChangeRow[];
  readonly details: readonly DetailRow[];
}

/**
 * Splits an entry's data into "before → after" rows and plain detail rows.
 * Only data that already carries both sides counts as a change: `before` with `after`,
 * or `from` with `to`. Everything else stays a plain detail.
 */
export function viewEntry(data: Data, words?: Words): EntryView {
  if (!data) return { changes: [], details: [] };
  const changes: ChangeRow[] = [];
  const used = new Set<string>();

  const { before, after } = data;
  if (isPlainObject(before) && isPlainObject(after)) {
    used.add('before').add('after');
    const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
    for (const key of keys) {
      const from = valueText(key, before[key], words);
      const to = valueText(key, after[key], words);
      if (from !== to) changes.push({ key, label: readableKey(key), from, to });
    }
  }
  if ('from' in data && 'to' in data) {
    used.add('from').add('to');
    changes.push({
      key: 'from-to',
      label: readableKey('value'),
      from: valueText('from', data.from, words),
      to: valueText('to', data.to, words),
    });
  }

  const details = Object.entries(data)
    .filter(([key]) => !used.has(key))
    .map(([key, value]) => ({
      key,
      // The code of another record keeps "id" in its name: "Task id".
      label: isCode(value) && key.endsWith('Id') ? `${readableKey(key)} id` : readableKey(key),
      value: valueText(key, value, words),
      block: !isSimple(value),
    }));
  return { changes, details };
}
