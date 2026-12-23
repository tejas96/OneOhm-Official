import { dayText } from '@oneohm/shared';

/** What a number fact can be on a real site. `above` means more than, not equal to. */
interface Limit {
  readonly above?: number;
  readonly min?: number;
  readonly max?: number;
  readonly below?: number;
  /** Why, when the limit alone does not explain itself. */
  readonly why?: string;
}

/**
 * Values outside these cannot be true, and they print on papers the government reads (QA
 * A-84, A-45): 99999 Ω of earth resistance stood over "certified: less than 5 Ohms".
 */
const LIMITS: Readonly<Record<string, Limit>> = {
  site_floors: { max: 40 },
  dc_cable_meters: { above: 0, max: 5000 },
  ac_cable_meters: { above: 0, max: 5000 },
  roof_length_m: { above: 0, max: 1000 },
  roof_width_m: { above: 0, max: 1000 },
  land_length_m: { above: 0, max: 5000 },
  land_width_m: { above: 0, max: 5000 },
  shadow_free_area_sqm: { above: 0 },
  sanctioned_capacity_kw: { above: 0, max: 100_000 },
  module_wattage: { min: 50, max: 1000 },
  module_count: { above: 0, max: 100_000 },
  module_efficiency: { above: 0, max: 100 },
  earthing_resistance: {
    above: 0,
    below: 5,
    why: 'The Work Completion Report certifies less than 5 Ω. Improve the earthing and measure again.',
  },
  installed_capacity_kw: { above: 0, max: 100_000 },
  inverter_total_kw: { above: 0, max: 100_000 },
  module_total_kw: { above: 0, max: 100_000 },
  cmc_period_years: { above: 0, max: 30 },
  loan_sanctioned_amount: { above: 0 },
};

/** Things that already happened when they are recorded: never a day still to come. */
const HAPPENED: ReadonlySet<string> = new Set([
  'sanction_date',
  'purchase_order_date',
  'project_onboarded_date',
  'installation_date',
  'commissioning_date',
  'loan_sanctioned_on',
  'application_date',
  'agreement_date',
]);

const YEAR_KEY = 'inverter_year_of_manufacturing';
const OLDEST_YEAR = 2000;

function limitWords({ above, min, max, below }: Limit): string {
  const low =
    above !== undefined ? `more than ${above}` : min !== undefined ? `${min} or more` : '';
  const high =
    below !== undefined
      ? `less than ${below}`
      : max !== undefined
        ? `${max.toLocaleString('en-IN')} or less`
        : '';
  return [low, high].filter(Boolean).join(' and ');
}

/** Why a well-formed number or date cannot be true, without the label; null when it can. */
export function factLimitProblem(key: string, typed: string, today: string): string | null {
  if (key === YEAR_KEY) {
    const thisYear = Number(today.slice(0, 4));
    const year = Number(typed);
    if (year >= OLDEST_YEAR && year <= thisYear) return null;
    return `enter a year from ${OLDEST_YEAR} to ${thisYear}.`;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(typed)) {
    if (HAPPENED.has(key) && typed > today) return `this is after today (${dayText(today)}).`;
    return Number(typed.slice(0, 4)) < OLDEST_YEAR ? `enter a year from ${OLDEST_YEAR}.` : null;
  }
  const limit = LIMITS[key];
  if (!limit) return null;
  const value = Number(typed);
  const fits =
    (limit.above === undefined || value > limit.above) &&
    (limit.min === undefined || value >= limit.min) &&
    (limit.max === undefined || value <= limit.max) &&
    (limit.below === undefined || value < limit.below);
  if (fits) return null;
  return `enter ${limitWords(limit)}.${limit.why ? ` ${limit.why}` : ''}`;
}

const numberOf = (value: string | undefined): number | null => {
  const parsed = value?.trim() ? Number(value) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : null;
};

/** "A1, A2\nA3" → ["A1", "A2", "A3"]: one per line, or separated by commas or spaces. */
export const splitSerials = (value: string): string[] =>
  value
    .split(/[\s,;]+/)
    .map((serial) => serial.trim())
    .filter(Boolean);

/** Why these serials cannot belong to this many panels; null when they can, or none are typed. */
function serialProblem(typed: string | undefined, panels: number | null): string | null {
  const serials = splitSerials(typed ?? '');
  const twice = serials.find(
    (serial, at) =>
      serials.findIndex((other) => other.toUpperCase() === serial.toUpperCase()) !== at,
  );
  if (twice) return `${twice} is in the list two times. Every panel has its own serial number.`;
  if (panels === null || serials.length === 0 || serials.length === panels) return null;
  return `You typed ${serials.length} serial ${serials.length === 1 ? 'number' : 'numbers'} for ${panels} ${panels === 1 ? 'panel' : 'panels'}. Every panel needs one.`;
}

/**
 * Facts that disagree with each other, keyed by the box to correct: a serial for every panel
 * (QA A-83), and a shadow-free area that fits on the roof or land (QA A-45). `known` holds
 * what the project already has, for a set that is typed in two goes.
 */
export function factSetProblems(
  typed: Readonly<Record<string, string>>,
  known: Readonly<Record<string, string>> = {},
): Record<string, string> {
  const problems: Record<string, string> = {};
  const facts = { ...known, ...typed };
  const touches = (...keys: string[]) => keys.some((key) => typed[key]?.trim());

  if (touches('module_count', 'module_serial_numbers')) {
    const serials = serialProblem(facts.module_serial_numbers, numberOf(facts.module_count));
    if (serials) problems.module_serial_numbers = serials;
  }

  const area = numberOf(facts.shadow_free_area_sqm);
  for (const [length, width, place] of [
    ['roof_length_m', 'roof_width_m', 'roof'],
    ['land_length_m', 'land_width_m', 'land'],
  ] as const) {
    const [long, wide] = [numberOf(facts[length]), numberOf(facts[width])];
    if (!touches('shadow_free_area_sqm', length, width) || !area || !long || !wide) continue;
    if (area > long * wide * 1.01)
      problems.shadow_free_area_sqm = `This is more than the whole ${place} (${long} m × ${wide} m = ${Math.round(long * wide)} m²).`;
  }
  return problems;
}
