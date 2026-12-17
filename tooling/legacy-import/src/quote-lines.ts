// Step 15: an old quote version's own lines and money, moved as they were (never re-priced).
// Old line prices are costs; the old profit sits on top. Each line's sale amount is its cost
// scaled so the lines add up to the old subtotal; discount and GST are spread so every line
// and the header add up to the paise.
import { rupeesToPaise } from './shared.js';

type Json = Record<string, unknown>;
const obj = (v: unknown): Json => (v && typeof v === 'object' ? (v as Json) : {});
const list = (v: unknown): Json[] => (Array.isArray(v) ? (v as Json[]) : []);
export const num = (v: unknown): number => (v === null || v === undefined ? 0 : Number(v) || 0);
const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

export interface Money {
  readonly subtotal: number;
  readonly discount: number;
  readonly tax: number;
  readonly total: number;
}

/** The old stored final price wins; subtotal is what makes subtotal − discount + GST = total. */
export function moneyOf(finalPrice: unknown, snapshot: Json): Money {
  const total = rupeesToPaise(String(finalPrice));
  const discount = rupeesToPaise(num(snapshot.discountAmount));
  const tax = rupeesToPaise(num(obj(snapshot.pricing).totalGst));
  return { subtotal: total + discount - tax, discount, tax, total };
}

interface Part {
  readonly key: string;
  readonly description: string;
  readonly category: string;
  readonly quantity: number;
  readonly unit: string;
  readonly taxRateBp: number;
  /** Old cost in paise (0 when the old quote kept no item list). */
  readonly costPaise: number;
  /** Share of the subtotal this part takes. */
  readonly weight: number;
  /** Old product id, for panels and inverters. */
  readonly oldProductId: string | null;
  /** The old GST on this part, when the old quote kept it per part. */
  readonly fixedTax?: number;
}

export interface Line extends Omit<Part, 'weight' | 'oldProductId' | 'fixedTax'> {
  readonly position: number;
  readonly oldProductId: string | null;
  readonly amountPaise: number;
  readonly discountPaise: number;
  readonly taxPaise: number;
  readonly totalPaise: number;
  readonly unitPricePaise: number;
  readonly unitCostPaise: number;
}

const INSTALL: Record<string, [string, string]> = {
  installation_labor: ['installation', 'Installation labour'],
  electrical_work: ['electrical', 'Electrical work'],
  fixed_material: ['electrical', 'Fixed material'],
  variable_floor_adjusted: ['installation', 'Floor work'],
  transport: ['transport', 'Transport'],
  loading_unloading: ['transport', 'Loading and unloading'],
  msedcl_charges: ['liaisoning', 'MSEDCL charges'],
};

/** True when the old version kept its item list (panels, inverters, structure, installation). */
export const hasItems = (snapshot: Json) => Array.isArray(obj(snapshot.calculation).panels);

function itemParts(snapshot: Json): Part[] {
  const calc = obj(snapshot.calculation);
  const parts: Part[] = [];
  const keyed = (base: string, i: number) => (i === 0 ? base : `${base}-${i + 1}`);
  for (const [i, p] of list(calc.panels).entries()) {
    const cost = rupeesToPaise(num(p.lineTotal));
    const watts = num(p.wattagePerPanel);
    parts.push({
      key: keyed('panel', i),
      description: `${text(p.name) || text(p.brand)} ${watts} Wp${p.isDcr ? ' (DCR)' : ' (non-DCR)'}`,
      category: 'panel',
      quantity: num(p.quantity) || 1,
      unit: 'nos',
      taxRateBp: Math.round(num(p.gstRate) * 100),
      costPaise: cost,
      weight: cost,
      oldProductId: text(p.productId) || null,
    });
  }
  for (const [i, v] of list(obj(calc.inverters).inverters).entries()) {
    const cost = rupeesToPaise(num(v.lineTotal));
    parts.push({
      key: keyed('inverter', i),
      description: text(v.name) || text(v.brand),
      category: 'inverter',
      quantity: num(v.quantity) || 1,
      unit: 'nos',
      taxRateBp: Math.round(num(v.gstRate) * 100),
      costPaise: cost,
      weight: cost,
      oldProductId: text(v.productId) || null,
    });
  }
  const s = obj(calc.structure);
  const structureCost = rupeesToPaise(num(s.lineTotal));
  if (structureCost > 0)
    parts.push({
      key: 'structure',
      description: text(s.name) || 'Mounting structure',
      category: 'structure',
      quantity: num(s.quantity) || 1,
      unit: 'set',
      taxRateBp: Math.round(num(s.gstRate) * 100),
      costPaise: structureCost,
      weight: structureCost,
      oldProductId: null,
    });
  const install = obj(calc.installation);
  for (const [k, v] of Object.entries(obj(install.breakdown))) {
    const cost = rupeesToPaise(num(v));
    if (cost <= 0) continue;
    const [category, description] = INSTALL[k] ?? ['other', k.replace(/_/g, ' ')];
    parts.push({
      key: k,
      description,
      category,
      quantity: 1,
      unit: 'job',
      taxRateBp: Math.round(num(install.gstRate) * 100),
      costPaise: cost,
      weight: cost,
      oldProductId: null,
    });
  }
  return parts;
}

/** Owner (Q2): a version with totals only gets one line per GST part, with its old GST. */
function summaryParts(snapshot: Json): Part[] {
  const p = obj(snapshot.pricing);
  const split = p.gst12On70Percent !== undefined;
  const equipTax = rupeesToPaise(num(split ? p.gst12On70Percent : p.gst5OnEquipment));
  const serviceTax = rupeesToPaise(num(split ? p.gst18On30Percent : p.gst18OnServices));
  const equipRate = split ? 1200 : 500;
  const part = (key: string, description: string, category: string, rate: number, tax: number) => ({
    key,
    description,
    category,
    quantity: 1,
    unit: 'lot',
    taxRateBp: rate,
    costPaise: 0,
    weight: Math.round((tax * 10_000) / rate),
    oldProductId: null,
    fixedTax: tax,
  });
  return [
    part('equipment', 'Panels, inverter and equipment', 'other', equipRate, equipTax),
    part('services', 'Structure, installation and services', 'installation', 1800, serviceTax),
  ];
}

/** Splits `total` in proportion to `weights`; the rounding rest goes to the largest share. */
export function split(total: number, weights: readonly number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  const shares = weights.map((w) =>
    sum > 0 ? Math.round((total * w) / sum) : Math.round(total / weights.length),
  );
  const rest = total - shares.reduce((a, b) => a + b, 0);
  const big = weights.indexOf(Math.max(...weights));
  shares[big] = (shares[big] ?? 0) + rest;
  return shares;
}

/** The lines of one old version, adding up exactly to `money`. */
export function linesOf(snapshot: Json, money: Money): Line[] {
  const parts = hasItems(snapshot) ? itemParts(snapshot) : summaryParts(snapshot);
  const amounts = split(
    money.subtotal,
    parts.map((p) => p.weight),
  );
  const discounts = split(money.discount, amounts);
  const fixed = parts.every((p) => p.fixedTax !== undefined);
  const taxes = fixed
    ? fixedTaxes(parts, money.tax)
    : split(
        money.tax,
        parts.map((p, i) => ((amounts[i] ?? 0) - (discounts[i] ?? 0)) * p.taxRateBp),
      );
  return parts.map(({ weight: _w, fixedTax: _f, ...p }, i) => {
    const amount = amounts[i] ?? 0;
    const discount = discounts[i] ?? 0;
    const tax = taxes[i] ?? 0;
    return {
      ...p,
      position: i,
      amountPaise: amount,
      discountPaise: discount,
      taxPaise: tax,
      totalPaise: amount - discount + tax,
      unitPricePaise: Math.round(amount / p.quantity),
      unitCostPaise: Math.round(p.costPaise / p.quantity),
    };
  });
}

/** The old GST per part; any rounding gap to the stored total goes to the larger part. */
function fixedTaxes(parts: readonly Part[], total: number): number[] {
  const taxes = parts.map((p) => p.fixedTax ?? 0);
  const rest = total - taxes.reduce((a, b) => a + b, 0);
  const big = taxes.indexOf(Math.max(...taxes));
  taxes[big] = (taxes[big] ?? 0) + rest;
  return taxes;
}
