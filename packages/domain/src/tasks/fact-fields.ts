import { todayIn } from '@oneohm/shared';
import { isValidAadhaar } from '../people/identity-numbers';
import { factLimitProblem } from './fact-limits';
import { STRUCTURE_CHOICES } from './structure-choices';

/**
 * The facts tasks record (they feed the statutory reports), with the label people read
 * and the kind of input to show. One list for the API's errors, the web and the apps.
 */
export type FactInput = 'text' | 'number' | 'date' | 'long' | 'choice';

export interface FactField {
  readonly key: string;
  readonly label: string;
  readonly input: FactInput;
  readonly hint?: string;
  /** The values to pick from, for a `choice`. */
  readonly options?: readonly string[];
}

type FieldSpec = readonly [
  label: string,
  input?: FactInput,
  hint?: string,
  options?: readonly string[],
];

const SPECS: Readonly<Record<string, FieldSpec>> = {
  site_floors: ['Number of floors', 'number', 'Above the ground floor. 0 means ground floor only.'],
  structure_type: ['Structure type', 'choice', 'The structure the site needs.', STRUCTURE_CHOICES],
  dc_cable_meters: ['DC cable length (m)', 'number'],
  ac_cable_meters: ['AC cable length (m)', 'number'],
  cable_runs: [
    'Cable runs by floor and route',
    'long',
    'One run per line, e.g. DC, floor 2: 12 m across, 6 m up, 2 runs',
  ],
  roof_length_m: ['Roof length (m)', 'number'],
  roof_width_m: ['Roof width (m)', 'number'],
  shadow_free_area_sqm: ['Shadow-free area (m²)', 'number'],
  land_length_m: ['Land length (m)', 'number'],
  land_width_m: ['Land width (m)', 'number'],
  site_measurements: [
    'Measurements',
    'long',
    'What you measured, with units, e.g. Roof 12 m × 8 m',
  ],
  consumer_number: ['Consumer number'],
  sanctioned_capacity_kw: ['Sanctioned load (kW)', 'number'],
  meter_holder_name: ['Meter holder name'],
  sanction_number: ['DISCOM sanction number'],
  sanction_date: ['DISCOM sanction date', 'date'],
  purchase_order_number: ['Purchase order number'],
  purchase_order_date: ['Purchase order date', 'date'],
  module_make: ['Panel make'],
  module_wattage: ['Panel wattage (Wp)', 'number'],
  cell_manufacturer_name: ['Cell manufacturer'],
  cell_gst_invoice_no: ['Cell GST invoice number'],
  module_serial_numbers: ['Panel serial numbers', 'long', 'One per line, or separated by commas'],
  module_count: ['Number of panels', 'number'],
  inverter_make: ['Inverter make'],
  inverter_serial_number: ['Inverter serial number'],
  battery_serial_number: ['Battery serial number'],
  earthing_resistance: ['Earthing resistance (Ω)', 'number'],
  meter_serial_number: ['Generation meter serial number'],
  meter_make: ['Meter make'],
  meter_capacity: ['Meter capacity'],
  installed_capacity_kw: ['Installed capacity (kW)', 'number'],
  inverter_total_kw: ['Inverter capacity (kW)', 'number'],
  module_total_kw: ['Module capacity (kW)', 'number'],
  consumer_name: ['Consumer name'],
  consumer_phone: ['Consumer mobile'],
  consumer_email: ['Consumer email'],
  site_address: ['Site address', 'long'],
  site_city: ['District'],
  site_state: ['State'],
  system_cost: ['System cost'],
  project_onboarded_date: ['Onboarding date', 'date'],
  module_model_number: [
    'Panel ALMM model number',
    'text',
    'The model as listed on the ALMM, from the panel label or datasheet',
  ],
  module_efficiency: ['Panel efficiency (%)', 'number'],
  module_warranty: [
    'Panel warranty (product + performance)',
    'text',
    'For example 12 years product, 25 years performance',
  ],
  inverter_make_model: ['Inverter make and model'],
  charge_controller_type: ['Charge controller / MPPT type', 'text', 'For example MPPT, 2 trackers'],
  inverter_hpd: ['Inverter HPD', 'text', 'As printed on the inverter datasheet'],
  inverter_year_of_manufacturing: [
    'Inverter year of manufacture',
    'number',
    'From the inverter label, for example 2026',
  ],
  lightning_arrester_text: ['Lightning arrester', 'text', 'Type and number fitted, if any'],
  cmc_period_years: [
    'CMC period (years)',
    'number',
    'Comprehensive maintenance contract; 5 years under PM Surya Ghar',
  ],
  consumer_aadhaar_number: [
    'Consumer Aadhaar number',
    'text',
    '12 digits from the Aadhaar card; printed on the Work Completion Report',
  ],
  installation_date: ['Installation date', 'date'],
  commissioning_date: ['Commissioning date', 'date'],
  application_number: ['DISCOM application number'],
  // Loan steps write these into the loan record (QA F45).
  loan_application_number: ['Bank loan application number'],
  loan_sanctioned_amount: ['Loan amount sanctioned (₹)', 'number'],
  loan_sanctioned_on: ['Loan sanction date', 'date'],
  ev_meter_number: ['EV meter number'],
  // Filled from the site's DISCOM office (Settings → DISCOMs → Offices); typed when none.
  discom_office: ['DISCOM office', 'text', 'The division, for example Sangli Urban'],
  discom_circle: ['DISCOM circle'],
  discom_office_address: ['DISCOM office address', 'long'],
  // Kept from the old app's project reports (migration Step 16); no task records them.
  earthing_details: ['Earthing details', 'text', 'Each earth pit, for example 3 Ω, 4 Ω, 3 Ω'],
  application_date: ['DISCOM application date', 'date'],
  agreement_date: ['Agreement date', 'date'],
  witness_consumer_name: ['Witness for the consumer'],
  witness_licensee_name: ['Witness for the licensee'],
  signatory_licensee_name: ['Licensee signatory'],
  licensee_address: ['Licensee address', 'long'],
};

/** A readable name for any fact key, known or not. */
export function factLabel(key: string): string {
  const known = SPECS[key]?.[0];
  if (known) return known;
  const words = key.replace(/_/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** The label, input kind and hint for one fact. */
export function factField(key: string): FactField {
  const spec = SPECS[key];
  const input = spec?.[1] ?? (key.endsWith('_date') ? 'date' : 'text');
  const hint = spec?.[2];
  const options = spec?.[3];
  return {
    key,
    label: factLabel(key),
    input,
    ...(hint ? { hint } : {}),
    ...(options ? { options } : {}),
  };
}

/** Counts and years: a fraction of a floor or a panel makes no sense on a report. */
const WHOLE_NUMBERS = new Set([
  'site_floors',
  'module_count',
  'cmc_period_years',
  'inverter_year_of_manufacturing',
]);

const sameText = (left: string, right: string) => left.toLowerCase() === right.toLowerCase();

const isRealDate = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;

/**
 * Why a typed value does not fit its fact's kind of input, or null. Numbers are plain and
 * not negative (reports add and print them); dates are real ones written YYYY-MM-DD; both
 * must be possible on a real site (see `fact-limits.ts`). `choices` replaces the built-in
 * choices with the project's own.
 */
export function factProblem(
  key: string,
  value: string,
  choices?: readonly string[],
  today = todayIn(),
): string | null {
  const field = factField(key);
  const { label, input } = field;
  const options = choices ?? field.options;
  const typed = value.trim();
  if (typed === '') return null;
  if (input === 'number' && !/^\d+(\.\d+)?$/.test(typed))
    return `${label}: enter a number, like 12 or 12.5.`;
  if (WHOLE_NUMBERS.has(key) && !/^\d+$/.test(typed)) return `${label}: enter a whole number.`;
  // Printed on the Work Completion Report; the same check as on the customer page.
  if (key === 'consumer_aadhaar_number' && !isValidAadhaar(typed))
    return `${label}: enter the 12-digit number exactly as on the card.`;
  if (input === 'date' && !isRealDate(typed))
    return `${label}: enter a date as YYYY-MM-DD, like 2026-11-04.`;
  if (input === 'number' || input === 'date') {
    const limit = factLimitProblem(key, typed, today);
    if (limit) return `${label}: ${limit}`;
  }
  if (input === 'choice' && options && !options.some((option) => sameText(option, typed)))
    return `${label}: pick one of ${options.join(', ')}.`;
  return null;
}

/** Every typed value that does not fit its fact, keyed by fact. */
export function factProblems(
  facts: Readonly<Record<string, string>>,
  choices: Readonly<Record<string, readonly string[]>> = {},
  today = todayIn(),
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(facts)
      .map(([key, value]) => [key, factProblem(key, value, choices[key], today)] as const)
      .filter((entry): entry is readonly [string, string] => entry[1] !== null),
  );
}

export const KNOWN_FACT_KEYS: readonly string[] = Object.keys(SPECS);
