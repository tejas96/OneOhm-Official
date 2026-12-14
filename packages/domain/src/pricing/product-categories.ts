import type { Unit } from './units';

/**
 * What the catalog sells: goods. Installation, transport and liaisoning are line
 * categories too, but the rate card prices them, so they are never products.
 */
export const PRODUCT_CATEGORIES = [
  'panel',
  'inverter',
  'battery',
  'structure',
  'cable',
  'electrical',
  'other',
] as const;
export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export const isProductCategory = (value: string): value is ProductCategory =>
  (PRODUCT_CATEGORIES as readonly string[]).includes(value);

/** Stored in an inverter's `technology`; the quotation builder matches the system type by it. */
export const INVERTER_TYPES = ['On-grid', 'Hybrid', 'Off-grid'] as const;
export type InverterType = (typeof INVERTER_TYPES)[number];

/** The type an inverter's SKU or name tells ("Hybrid inverter 5 kW"); on-grid when it is silent. */
export function inverterTypeFromName(text: string): InverterType {
  if (/hyb/i.test(text)) return 'Hybrid';
  if (/off.?grid/i.test(text)) return 'Off-grid';
  return 'On-grid';
}

/** Every specification that belongs to some categories only. */
export const SPEC_FIELDS = [
  'wattageWp',
  'minWattageWp',
  'maxWattageWp',
  'performanceWarrantyYears',
  'ratedW',
  'capacityWh',
  'phase',
  'mpptCount',
  'voltage',
  'technology',
  'efficiencyBp',
  'warrantyYears',
] as const;
export type SpecField = (typeof SPEC_FIELDS)[number];

/** The specifications each category has. The form shows these, and a save clears all others. */
export const CATEGORY_FIELDS: Readonly<Record<ProductCategory, readonly SpecField[]>> = {
  panel: [
    'wattageWp',
    'minWattageWp',
    'maxWattageWp',
    'performanceWarrantyYears',
    'technology',
    'efficiencyBp',
    'warrantyYears',
  ],
  inverter: [
    'ratedW',
    'phase',
    'mpptCount',
    'voltage',
    'technology',
    'efficiencyBp',
    'warrantyYears',
  ],
  battery: ['ratedW', 'capacityWh', 'technology', 'warrantyYears'],
  structure: [],
  cable: [],
  electrical: [],
  other: [],
};

/** The units a category is counted in; the first is the usual one. */
export const CATEGORY_UNITS: Readonly<Record<ProductCategory, readonly Unit[]>> = {
  panel: ['nos'],
  inverter: ['nos'],
  battery: ['nos'],
  structure: ['nos', 'set', 'kg', 'm', 'kW'],
  cable: ['m', 'lot'],
  electrical: ['nos', 'set', 'lot'],
  other: ['nos', 'pair', 'set', 'm', 'kg', 'lot'],
};
