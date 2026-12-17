// Step 15: old quote fields → the new quotation header. Owner decisions are in
// docs/migration/step15-quotations-gap-register.md (Q1–Q7).
import { subsidyCategory } from './customer-map.js';
import { num } from './quote-lines.js';

export type Row = Record<string, unknown> & { id: string };
type Json = Record<string, unknown>;
const obj = (v: unknown): Json => (v && typeof v === 'object' ? (v as Json) : {});
const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

export interface Product {
  readonly id: string;
  readonly category: string;
  readonly brand: string;
  readonly wattage: number | null;
  readonly min: number | null;
  readonly max: number | null;
  readonly ratedW: number | null;
  readonly dcr: boolean;
  readonly active: boolean;
}

/** Old structure keys → the Rate card's structure kinds (Step 13); unknown → custom. */
export function structureKey(snapshot: Json, kinds: ReadonlySet<string>): string {
  const raw =
    text(obj(snapshot.inputs).structureType) ||
    text(obj(obj(snapshot.calculation).structure).structureType);
  const key = raw.toLowerCase().replace(/\s+/g, '_').replace('aluminum', 'aluminium');
  return kinds.has(key) ? key : 'custom';
}

export const categoryOf = (projectType: unknown) => subsidyCategory(text(projectType) || null);

/** Why the old quote had no subsidy, in the new app's words; null when it had one. */
export function ineligible(category: string, snapshot: Json, subsidyPaise: number) {
  if (subsidyPaise > 0) return null;
  if (category === 'commercial') return 'commercial';
  if (text(obj(snapshot.inputs).dcrPreference) === 'non_dcr_only') return 'non_dcr_panels';
  return null;
}

const near = (target: number) => (p: Product) =>
  p.min !== null && p.max !== null && target >= p.min && target <= p.max
    ? 0
    : Math.abs((p.wattage ?? 0) - target);

/**
 * Owner (Q2): a version with no item list gets its panel by the old brand + watts and DCR
 * choice. With no brand, the panel most used on old quotes. `guessed` marks that case.
 */
export function pickPanel(products: readonly Product[], popular: string, snapshot: Json) {
  const inputs = obj(snapshot.inputs);
  const brand = text(inputs.preferredPanelBrand).toLowerCase();
  const watts = num(inputs.preferredPanelWattage);
  const dcr = text(inputs.dcrPreference) !== 'non_dcr_only';
  const pool = products.filter(
    (p) =>
      p.category === 'panel' && p.dcr === dcr && brand && p.brand.toLowerCase().includes(brand),
  );
  if (pool.length === 0) return { id: popular, guessed: true };
  const best = [...pool].sort(
    (a, b) => (watts ? near(watts)(a) - near(watts)(b) : 0) || Number(b.active) - Number(a.active),
  )[0];
  return { id: best?.id ?? popular, guessed: false };
}

/**
 * The inverter by the old brand and the system size (on-grid models first). With no brand,
 * the size decides among all inverters, and the one most used on old quotes wins a tie.
 */
export function pickInverter(
  products: readonly Product[],
  uses: ReadonlyMap<string, number>,
  snapshot: Json,
) {
  const inputs = obj(snapshot.inputs);
  const brand = text(inputs.preferredInverterBrand).toLowerCase();
  const kw =
    num(inputs.preferredInverterCapacityKw) ||
    num(inputs.actualSystemSizeKw) ||
    num(inputs.dcrSystemSizeKw) + num(inputs.nonDcrSystemSizeKw) ||
    num(obj(snapshot.calculation).actualSystemSizeKw);
  const all = products.filter((p) => p.category === 'inverter');
  const byBrand = all.filter((p) => brand && p.brand.toLowerCase().includes(brand));
  const pool = byBrand.length > 0 ? byBrand : all;
  const hybrid = (p: Product) => Number(p.brand.toLowerCase().includes('hybrid'));
  const gap = (p: Product) => Math.abs((p.ratedW ?? 0) - kw * 1000);
  const used = (p: Product) => uses.get(p.id) ?? 0;
  const best = [...pool].sort(
    (a, b) =>
      hybrid(a) - hybrid(b) ||
      gap(a) - gap(b) ||
      used(b) - used(a) ||
      Number(b.active) - Number(a.active),
  )[0];
  if (!best) throw new Error('The catalog has no inverter.');
  return { id: best.id, guessed: byBrand.length === 0 };
}

/**
 * Owner (Q5): the old notes, each version's change summary and the customer's typed
 * accepted-by name go into the quotation's notes.
 */
export function notesFor(quote: Row, versions: readonly Row[], itemList: boolean): string | null {
  const out: string[] = [];
  if (text(quote.internal_notes)) out.push(`Internal note: ${text(quote.internal_notes)}`);
  if (text(quote.customer_notes)) out.push(`Note for the customer: ${text(quote.customer_notes)}`);
  for (const v of [...versions].sort((a, b) => num(a.version_number) - num(b.version_number)))
    if (text(v.change_summary)) out.push(`Rev ${num(v.version_number)}: ${text(v.change_summary)}`);
  if (text(quote.accepted_by_customer_signature))
    out.push(`Accepted by: ${text(quote.accepted_by_customer_signature)}`);
  if (!itemList) out.push('The old quote kept totals only; its lines are built from the totals.');
  const joined = out.join('\n');
  return joined ? joined.slice(0, 2000) : null;
}

/** How many panels: the old item list, else old watts ÷ the panel's watts. */
export function moduleCount(snapshot: Json, totalWp: number, panel: Product | undefined) {
  const panels = obj(snapshot.calculation).panels;
  if (Array.isArray(panels)) return panels.reduce((n: number, p) => n + num(obj(p).quantity), 0);
  const watts = num(obj(snapshot.inputs).preferredPanelWattage) || panel?.wattage || 0;
  return watts > 0 ? Math.max(1, Math.round(totalWp / watts)) : 1;
}
