import {
  CATEGORY_FIELDS,
  CATEGORY_UNITS,
  INVERTER_TYPES,
  isProductCategory,
  SPEC_FIELDS,
} from './product-categories';

/** Single or three phase: an inverter's output, and a site's supply. */
export const ELECTRIC_PHASES = ['single', 'three'] as const;
export type ElectricPhase = (typeof ELECTRIC_PHASES)[number];

/** Short phase text for labels: "1-ph" or "3-ph". */
export const phaseShort = (phase: ElectricPhase): string => (phase === 'single' ? '1-ph' : '3-ph');

/** Limits for the catalog's specification fields (catalog spec §1). */
export const PRODUCT_FIELD_LIMITS = {
  modelNumber: 60,
  description: 300,
  minWattageWp: 100,
  maxWattageWp: 1000,
  performanceYears: 40,
  mpptCount: 24,
  voltage: 40,
  capacityWh: 5_000_000,
} as const;

/** Smaller than this is a slip: kilowatts typed into a box of watts, or the other way round. */
export const MIN_RATED_W = 300;
export const MIN_BATTERY_WH = 100;

export interface ProductSpecFields {
  readonly category?: string | undefined;
  readonly unit?: string | undefined;
  readonly dcr?: boolean | null | undefined;
  readonly wattageWp?: number | null | undefined;
  readonly ratedW?: number | null | undefined;
  readonly capacityWh?: number | null | undefined;
  readonly technology?: string | null | undefined;
  readonly efficiencyBp?: number | null | undefined;
  readonly warrantyYears?: number | null | undefined;
  readonly minWattageWp?: number | null | undefined;
  readonly maxWattageWp?: number | null | undefined;
  readonly performanceWarrantyYears?: number | null | undefined;
  readonly phase?: ElectricPhase | null | undefined;
  readonly mpptCount?: number | null | undefined;
  readonly voltage?: string | null | undefined;
}

/**
 * The same product with the specifications its category does not have set to null, and DCR
 * off for everything but panels. A service (priced in the rate card) has none.
 */
export function withCategoryFields<T extends ProductSpecFields>(product: T): T {
  const { category = '' } = product;
  const own: readonly string[] = isProductCategory(category) ? CATEGORY_FIELDS[category] : [];
  const cleared: Record<string, null | false> = {};
  for (const key of SPEC_FIELDS) if (!own.includes(key)) cleared[key] = null;
  if (category !== 'panel') cleared.dcr = false;
  return { ...product, ...cleared };
}

const isInverterType = (value: string | null | undefined): boolean =>
  (INVERTER_TYPES as readonly (string | null | undefined)[]).includes(value);
const tooSmall = (value: number | null | undefined, least: number): boolean =>
  !value || value < least;

/** The problems whose check is true, by field. */
const found = (checks: readonly (readonly [string, boolean, string])[]): Record<string, string> =>
  Object.fromEntries(checks.filter(([, wrong]) => wrong).map(([field, , text]) => [field, text]));

const NOT_A_TYPE = 'This is an inverter type. Type the technology, like TOPCon.';
const NEEDS: Partial<Record<string, (product: ProductSpecFields) => Record<string, string>>> = {
  panel: ({ wattageWp, minWattageWp: min, maxWattageWp: max, technology }) =>
    found([
      ['wattageWp', !wattageWp, 'Add the panel wattage (Wp).'],
      ['maxWattageWp', min != null && max == null, 'Add the highest wattage too.'],
      ['minWattageWp', max != null && min == null, 'Add the lowest wattage too.'],
      ['technology', isInverterType(technology), NOT_A_TYPE],
    ]),
  inverter: ({ ratedW, phase, technology }) =>
    found([
      ['ratedW', tooSmall(ratedW, MIN_RATED_W), 'Add the size in kW, like 3.3.'],
      ['phase', !phase, 'Choose the phase.'],
      ['technology', !isInverterType(technology), 'Choose the inverter type.'],
    ]),
  battery: ({ ratedW, capacityWh, technology }) =>
    found([
      ['ratedW', tooSmall(ratedW, MIN_RATED_W), 'Add the power in kW, like 5.'],
      ['capacityWh', tooSmall(capacityWh, MIN_BATTERY_WH), 'Add the storage in kWh, like 10.'],
      ['technology', isInverterType(technology), NOT_A_TYPE],
    ]),
};

/**
 * Why a complete product cannot be sold yet, by field, everything together: the size that
 * prices a system, an inverter's phase and type, a battery's storage, its unit, and what
 * `productFieldProblems` finds.
 */
export function productShapeProblems(product: ProductSpecFields): Record<string, string> {
  const { category = '', unit } = product;
  // Counted unit by unit in quotations and in the store, with a serial number each.
  const inPieces = isProductCategory(category) && CATEGORY_UNITS[category].length === 1;
  return {
    ...productFieldProblems(product),
    ...NEEDS[category]?.(product),
    ...found([['unit', inPieces && unit !== 'nos', 'Count this in pieces (nos).']]),
  };
}

/**
 * Cross-field problems in a product's specifications, by field. Values not given are not
 * checked, so a partial edit checks only what it can see; fields of another category are
 * ignored because they are cleared on save.
 */
export function productFieldProblems(product: ProductSpecFields): Record<string, string> {
  const problems: Record<string, string> = {};
  const panel = product.category === undefined || product.category === 'panel';
  if (!panel) return problems;
  const { wattageWp, minWattageWp: min, maxWattageWp: max } = product;
  if (min != null && max != null && min > max)
    problems.maxWattageWp = 'The highest wattage must be at least the lowest.';
  else if (wattageWp != null && min != null && wattageWp < min)
    problems.minWattageWp = 'The lowest wattage cannot be above the panel wattage.';
  else if (wattageWp != null && max != null && wattageWp > max)
    problems.maxWattageWp = 'The highest wattage cannot be below the panel wattage.';
  const { warrantyYears, performanceWarrantyYears: performance } = product;
  if (performance != null && warrantyYears != null && performance < warrantyYears)
    problems.performanceWarrantyYears =
      'The performance warranty must be at least the product warranty.';
  return problems;
}

/** "600–620 Wp" for a panel with a range, else "610 Wp"; empty when the wattage is unknown. */
export function panelWattageText(panel: {
  readonly wattageWp: number | null;
  readonly minWattageWp?: number | null | undefined;
  readonly maxWattageWp?: number | null | undefined;
}): string {
  const { minWattageWp: min, maxWattageWp: max } = panel;
  if (min && max && min !== max) return `${min}–${max} Wp`;
  return panel.wattageWp ? `${panel.wattageWp} Wp` : '';
}

/** True when the inverter's phase is known, the site's is known, and they differ. */
export function phaseMismatch(
  inverterPhase: ElectricPhase | null | undefined,
  sitePhase: ElectricPhase | null | undefined,
): boolean {
  return Boolean(inverterPhase && sitePhase && inverterPhase !== sitePhase);
}

/**
 * True when a recorded panel wattage falls outside the quoted panel's range. A missing
 * range, or a value that is not a number, never warns.
 */
export function wattageOutsideRange(
  recorded: number | string | null | undefined,
  panel: {
    readonly minWattageWp?: number | null | undefined;
    readonly maxWattageWp?: number | null | undefined;
  },
): boolean {
  const value = typeof recorded === 'string' ? Number(recorded.trim()) : recorded;
  if (value == null || !Number.isFinite(value) || value <= 0) return false;
  const { minWattageWp: min, maxWattageWp: max } = panel;
  if (min && value < min) return true;
  return Boolean(max && value > max);
}
