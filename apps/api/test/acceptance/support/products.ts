import type { Product } from '@oneohm/api-contracts';
import { rows } from './db';
import type { Session } from './http';

let made = 0;
const RUN = Date.now().toString(36).toUpperCase();

const COMMON = {
  brand: 'Form (test)',
  unit: 'nos',
  wattageWp: null,
  ratedW: null,
  dcr: false,
  costPaise: 0,
  taxRateBp: 500,
  active: true,
};

/** A complete inverter, as the product form sends it. */
export const inverterBody = (change: Record<string, unknown> = {}) => {
  made += 1;
  return {
    ...COMMON,
    sku: `FORM-${RUN}-${made}`,
    name: `Form inverter ${made} (test)`,
    category: 'inverter',
    ratedW: 5_000,
    phase: 'single',
    technology: 'Hybrid',
    efficiencyBp: 9_800,
    warrantyYears: 8,
    pricePaise: 80_000_00,
    ...change,
  };
};

/** A complete panel. */
export const panelBody = (change: Record<string, unknown> = {}) =>
  inverterBody({
    name: `Form panel ${made + 1} (test)`,
    category: 'panel',
    ratedW: null,
    phase: null,
    wattageWp: 550,
    minWattageWp: 530,
    maxWattageWp: 560,
    dcr: true,
    technology: 'TOPCon',
    efficiencyBp: 2_150,
    warrantyYears: 12,
    performanceWarrantyYears: 30,
    pricePaise: 13_000_00,
    ...change,
  });

/** Goods with no specifications. */
export const goodsBody = (category: string, unit: string, change: Record<string, unknown> = {}) =>
  inverterBody({
    name: `Form ${category} ${made + 1} (test)`,
    category,
    unit,
    ratedW: null,
    phase: null,
    technology: null,
    efficiencyBp: null,
    warrantyYears: null,
    pricePaise: 60_00,
    ...change,
  });

export const addProduct = (admin: Session, body: object): Promise<Product> =>
  admin.post<Product>('/catalog/products', body);

/** Off sale again: other scenarios quote the cheapest active panel and inverter. */
export const retireProducts = (): Promise<unknown> =>
  rows('UPDATE products SET active = false WHERE sku LIKE $1', [`FORM-${RUN}-%`]);
