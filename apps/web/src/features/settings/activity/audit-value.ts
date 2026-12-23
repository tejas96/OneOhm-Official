import { clockText } from '@oneohm/domain';
import { dayText, formatInr } from '@oneohm/shared';

/** The app's own words for a stored value (a right's name); undefined when it has none. */
export type Words = (value: string) => string | undefined;

const amount = (value: number) => value.toLocaleString('en-IN', { maximumFractionDigits: 2 });

/** How a number reads, by the unit that ends its field's name. */
const NUMBER_UNITS: readonly (readonly [end: string, text: (value: number) => string])[] = [
  ['Paise', formatInr],
  ['Bp', (value) => `${amount(value / 100)} %`],
  ['Wp', (value) => `${amount(value / 1000)} kW`],
  ['Wh', (value) => `${amount(value / 1000)} kWh`],
  ['W', (value) => `${amount(value / 1000)} kW`],
  ['M', (value) => `${amount(value)} m`],
];

/** Watt-peak of one panel is said in watts, not as a part of a kW. */
const PANEL_WATTS = /wattageWp$/i;

const MOMENT = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Kolkata',
});

/** Minutes after midnight are said as a clock time: 690 → "11:30 am". */
const CLOCK = /^(start|end)Min$/;

function numberText(key: string, value: number): string {
  if (CLOCK.test(key)) return clockText(value);
  if (PANEL_WATTS.test(key)) return `${amount(value)} W`;
  const unit = NUMBER_UNITS.find(([end]) => key.endsWith(end) && key !== end);
  return unit ? unit[1](value) : String(value);
}

/** A stored key such as "bank_transfer" reads "Bank transfer"; typed text stays as typed. */
function stringText(value: string, words?: Words): string {
  const known = words?.(value);
  if (known) return known;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return dayText(value);
  if (/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(value)) return MOMENT.format(new Date(value));
  if (!/^[a-z][a-z0-9]*(_[a-z0-9]+)+$/.test(value)) return value;
  const plain = value.replace(/_/g, ' ');
  return plain.charAt(0).toUpperCase() + plain.slice(1);
}

/** One stored value in plain words: money in rupees, rates in per cent, yes or no. */
export function valueText(key: string, value: unknown, words?: Words): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'number') return numberText(key, value);
  if (typeof value === 'string') return stringText(value, words);
  if (Array.isArray(value) && value.every((item) => typeof item !== 'object'))
    return value.length === 0 ? '—' : value.map((item) => valueText(key, item, words)).join(', ');
  return JSON.stringify(value, null, 2);
}
