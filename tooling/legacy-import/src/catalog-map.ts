// Pure old → new rules for Step 13 (catalog). Owner decisions:
// docs/migration/specs/catalog-decisions.md. No database access here.
import { inverterTypeFromName } from '@oneohm/domain';
import { rupeesToPaise, tidy } from './shared.js';

export type OldProduct = {
  id: string;
  name: string;
  code: string;
  description: string | null;
  model_number: string | null;
  unit_of_measure: string;
  product_warranty_years: number | null;
  performance_warranty_years: number | null;
  status: string;
  type_code: string;
  brand: string;
  spec: Record<string, unknown>;
  price: string | null;
  gst: string | null;
  multiplier: string | null;
  /** The old price row the price came from; null when the product had none. */
  price_id: string | null;
};

const TECHNOLOGY: Record<string, string> = { perc: 'Mono PERC', topcon: 'TOPCon', hjt: 'HJT' };
const PHASE: Record<string, 'single' | 'three'> = { single_phase: 'single', three_phase: 'three' };

const num = (value: unknown): number | null => {
  const n = typeof value === 'number' ? value : Number(value);
  return value === null || value === undefined || value === '' || Number.isNaN(n) ? null : n;
};

/** Owner: capitalise each word ("satara" → "Satara"); stray marks such as "`" are dropped. */
export const capitalise = (text: string) =>
  text
    .replace(/[`'"]+/g, '')
    .replace(/(^|[\s-])(\p{Ll})/gu, (_, gap: string, c: string) => gap + c.toUpperCase());

const kwToW = (kw: number | null) => (kw === null ? null : Math.round(kw * 1000));
const NO_PANEL = {
  wattageWp: null,
  minWattageWp: null,
  maxWattageWp: null,
  dcr: false,
  technology: null,
};
const NO_INVERTER = { ratedW: null, phase: null, mpptCount: null, voltage: null };

/** Panel-only fields. Owner: the price uses the lowest wattage of the batch range. */
function panelFields(s: Record<string, unknown>) {
  const minW = num(s.min_wattage) ?? num(s.wattage);
  return {
    wattageWp: minW,
    minWattageWp: minW,
    maxWattageWp: num(s.max_wattage) ?? num(s.wattage),
    dcr: s.is_dcr === true,
    technology: TECHNOLOGY[String(s.technology)] ?? null,
  };
}

function inverterFields(s: Record<string, unknown>) {
  return {
    ratedW: kwToW(num(s.capacity_kw)),
    phase: PHASE[String(s.phase_type)] ?? null,
    mpptCount: num(s.mppt_count),
    voltage: tidy(String(s.voltage ?? '')) ?? null,
  };
}

/** The old price per unit in rupees (panels: per Wp × the lowest wattage); null when unpriced. */
function unitPrice(p: OldProduct, minW: number | null): number | null {
  if (p.price === null) return null;
  return p.type_code === 'solar_panel' ? Number(p.price) * (minW ?? 0) : Number(p.price);
}

/**
 * Two old panels differ only by capitals in their code. The new app saves every SKU in capitals,
 * so the 575–590 Wp one gets its wattage in the code.
 */
const NEW_SKU: Record<string, string> = { 'WAAREE-Topcon-NONDCR': 'WAAREE-TOPCON-585-NONDCR' };
const skuOf = (code: string) => NEW_SKU[code.trim()] ?? code.trim().toUpperCase();

/** A panel or inverter as the new products row (keys in the column order of 02-catalog). */
export function productRow(p: OldProduct) {
  const panel = p.type_code === 'solar_panel';
  const panelSpec = panel ? panelFields(p.spec) : NO_PANEL;
  const inverterSpec = panel ? NO_INVERTER : inverterFields(p.spec);
  const efficiency = num(p.spec.efficiency);
  const perUnit = unitPrice(p, panelSpec.wattageWp);
  return {
    sku: skuOf(p.code),
    name: tidy(p.name) ?? p.code,
    brand: tidy(p.brand) ?? 'Unknown',
    category: panel ? 'panel' : 'inverter',
    unit: p.unit_of_measure === 'pcs' ? 'nos' : p.unit_of_measure,
    ...panelSpec,
    // An inverter's type is read from its code and name, as migration 0117 set it on live.
    technology: panel ? panelSpec.technology : inverterTypeFromName(`${skuOf(p.code)} ${p.name}`),
    ...inverterSpec,
    efficiencyBp: efficiency === null ? null : Math.round(efficiency * 100),
    warrantyYears: p.product_warranty_years,
    performanceWarrantyYears: panel ? p.performance_warranty_years : null,
    modelNumber: tidy(p.model_number) ?? null,
    description: tidy(p.description) ?? null,
    pricePaise: perUnit === null ? 0 : rupeesToPaise(perUnit.toFixed(2)),
    taxRateBp: Math.round(Number(p.gst ?? 5) * 100),
    // Owner: no old cost price, so 0 until the team fills it ("Not set" in the app).
    costPaise: 0,
    // No price in the old app: kept off new quotations until someone prices it.
    active: p.status === 'active' && perUnit !== null,
  };
}

/** Old structure kind (spec.structure_type) → rate card key; two match built-in kinds. */
export function structureKey(spec: Record<string, unknown>): string {
  const key = String(spec.structure_type ?? '').toLowerCase();
  if (key === 'aluminum_rail') return 'aluminium_rail';
  return key.replace(/[^a-z0-9_]/g, '_').slice(0, 40);
}

/** Owner: price per kW = old base price × the old cost multiplier (e.g. ₹700 × 10). */
export const structurePerKwPaise = (p: OldProduct) =>
  rupeesToPaise((Number(p.price ?? 0) * Number(p.multiplier ?? 1)).toFixed(2));

/** What the new product has no place for: kept in the archive file (owner: Archive). */
export function productExtras(p: OldProduct) {
  const { min_system_size_kw, max_system_size_kw, material, weight_kg, max_wind_speed_kmh } =
    p.spec;
  const extras = {
    min_system_size_kw,
    max_system_size_kw,
    material,
    weight_kg,
    max_wind_speed_kmh,
  };
  return Object.fromEntries(Object.entries(extras).filter(([, v]) => v !== undefined));
}
