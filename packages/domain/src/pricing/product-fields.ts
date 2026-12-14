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
} as const;

/** The specification fields that belong to one category only. */
export const PANEL_ONLY_FIELDS = [
  'minWattageWp',
  'maxWattageWp',
  'performanceWarrantyYears',
] as const;
export const INVERTER_ONLY_FIELDS = ['phase', 'mpptCount', 'voltage'] as const;

interface ProductSpecFields {
  readonly category?: string | undefined;
  readonly wattageWp?: number | null | undefined;
  readonly warrantyYears?: number | null | undefined;
  readonly minWattageWp?: number | null | undefined;
  readonly maxWattageWp?: number | null | undefined;
  readonly performanceWarrantyYears?: number | null | undefined;
  readonly phase?: ElectricPhase | null | undefined;
  readonly mpptCount?: number | null | undefined;
  readonly voltage?: string | null | undefined;
}

/**
 * The same product with the fields its category does not use set to null: panels keep the
 * wattage range and performance years, inverters keep phase, MPPT and voltage.
 */
export function withCategoryFields<T extends ProductSpecFields>(product: T): T {
  const cleared: Record<string, null> = {};
  if (product.category !== 'panel') for (const key of PANEL_ONLY_FIELDS) cleared[key] = null;
  if (product.category !== 'inverter') for (const key of INVERTER_ONLY_FIELDS) cleared[key] = null;
  return { ...product, ...cleared };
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
