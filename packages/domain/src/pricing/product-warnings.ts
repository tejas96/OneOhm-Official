import { inverterTypeFromName } from './product-categories';
import { type ElectricPhase, panelWattageText } from './product-fields';
import type { LineCategory } from './quote-pricing';

/**
 * What is unusual for a product, measured on OneOhm's own catalog (spec section 4): a price
 * or size outside these is almost always a slip, but it may be right, so it only warns.
 */
export const PRODUCT_LIMITS = {
  panelPaisePerWp: [10_00, 45_00],
  onGridPaisePerW: [1_50, 20_00],
  storagePaisePerW: [8_00, 120_00],
  inverterW: [1_000, 350_000],
  singlePhaseW: 10_000,
  batteryW: [1_000, 350_000],
  batteryWh: [1_000, 500_000],
  panelEfficiencyBp: [1_500, 2_600],
  inverterEfficiencyBp: [9_000, 9_990],
} as const;

export type ProductWarningCode =
  | 'panel_price'
  | 'inverter_price'
  | 'inverter_size'
  | 'single_phase_size'
  | 'battery_size'
  | 'battery_power'
  | 'efficiency'
  | 'cost_above_price'
  | 'gst_zero'
  | 'duplicate'
  | 'name_size'
  | 'name_dcr'
  | 'name_phase'
  | 'name_type'
  | 'name_technology';

export interface ProductWarning {
  readonly code: ProductWarningCode;
  /** What the sentence shows, already rounded. */
  readonly values: Readonly<Record<string, string>>;
}

/** A product, or a half-filled draft of one: anything may still be missing. */
export interface WarnedProduct {
  readonly id?: string | undefined;
  readonly sku?: string | null | undefined;
  readonly name?: string | null | undefined;
  readonly brand?: string | null | undefined;
  readonly modelNumber?: string | null | undefined;
  readonly category: LineCategory;
  readonly wattageWp?: number | null | undefined;
  readonly minWattageWp?: number | null | undefined;
  readonly maxWattageWp?: number | null | undefined;
  readonly ratedW?: number | null | undefined;
  readonly capacityWh?: number | null | undefined;
  readonly phase?: ElectricPhase | null | undefined;
  readonly technology?: string | null | undefined;
  readonly efficiencyBp?: number | null | undefined;
  readonly dcr?: boolean | null | undefined;
  readonly pricePaise?: number | null | undefined;
  readonly costPaise?: number | null | undefined;
  readonly taxRateBp?: number | null | undefined;
}

const L = PRODUCT_LIMITS;
const WP = /(\d{3})(?:\s*-\s*(\d{3}))?\s*w(?:p|\b)/gi;
/** "16kwh" is storage, not a size; "5KW Hybrid" is a size. */
const KW = /(\d+(?:\.\d+)?)\s*kw(?!\s*h(?:\b|r)|p)/gi;
const KWH = /(\d+(?:\.\d+)?)\s*kwh/gi;
const ONE_PHASE = /(?:^|\D)1\s*-?\s*ph|single\s*-?\s*ph/i;
const THREE_PHASE = /(?:^|\D)3\s*-?\s*ph|three\s*-?\s*ph/i;
const TYPES = [
  ['Hybrid', /hyb/i],
  ['Off-grid', /off.?grid/i],
  ['On-grid', /on.?grid/i],
] as const;
const PANEL_TECHNOLOGIES = [
  ['PERC', /perc/i],
  ['TOPCon', /top\s*-?con/i],
  ['HJT', /hjt/i],
] as const;

const outside = (value: number, [least, most]: readonly [number, number]): boolean =>
  value < least || value > most;
/** At most two decimals, no trailing zeros: 3300 W reads "3.3". */
const thousands = (value: number): string => String(Number((value / 1000).toFixed(2)));
const warn = (
  code: ProductWarningCode,
  values: Readonly<Record<string, string>> = {},
): ProductWarning => ({ code, values });
const when = (wrong: boolean, warning: () => ProductWarning): ProductWarning[] =>
  wrong ? [warning()] : [];
const named = (name: string, kinds: readonly (readonly [string, RegExp])[]) =>
  kinds.find(([, pattern]) => pattern.test(name));

/** The kW or kWh in a name against the stored size; the share is how far apart they may be. */
function nameSize(
  name: string,
  pattern: RegExp,
  stored: number,
  unit: string,
  share: number,
): ProductWarning[] {
  const sizes = [...name.matchAll(pattern)].map((match) => Number(match[1]));
  const fits = sizes.some((size) => Math.abs(size * 1000 - stored) <= stored * share);
  return when(sizes.length > 0 && !fits, () =>
    warn('name_size', { named: `${sizes[0]} ${unit}`, size: `${thousands(stored)} ${unit}` }),
  );
}

function panelWarnings(product: WarnedProduct, name: string): ProductWarning[] {
  const { wattageWp, minWattageWp, maxWattageWp, pricePaise, efficiencyBp, dcr } = product;
  const warnings: ProductWarning[] = [];
  if (wattageWp) {
    const perWp = (pricePaise ?? 0) / wattageWp;
    warnings.push(
      ...when(perWp > 0 && outside(perWp, L.panelPaisePerWp), () =>
        warn('panel_price', { perWatt: (perWp / 100).toFixed(2) }),
      ),
    );
    const [least, most] = [minWattageWp ?? wattageWp, maxWattageWp ?? wattageWp];
    const sizes = [...name.matchAll(WP)].map((match) => match.slice(1).filter(Boolean));
    const fits = sizes.flat().some((size) => Number(size) >= least && Number(size) <= most);
    warnings.push(
      ...when(sizes.length > 0 && !fits, () =>
        warn('name_size', {
          named: `${sizes[0]?.join('–')} Wp`,
          size: panelWattageText({ wattageWp, minWattageWp, maxWattageWp }),
        }),
      ),
    );
  }
  const saysDcr = /non[\s-]*dcr/i.test(name) ? false : /dcr/i.test(name) ? true : null;
  const technology = named(name, PANEL_TECHNOLOGIES);
  return [
    ...warnings,
    ...when(saysDcr !== null && dcr != null && saysDcr !== dcr, () => warn('name_dcr')),
    ...when(
      Boolean(technology && product.technology && !technology[1].test(product.technology)),
      () =>
        warn('name_technology', {
          named: technology?.[0] ?? '',
          technology: product.technology ?? '',
        }),
    ),
    ...efficiency(efficiencyBp, L.panelEfficiencyBp),
  ];
}

function inverterWarnings(product: WarnedProduct, name: string): ProductWarning[] {
  const { ratedW, phase, technology, pricePaise, sku } = product;
  const warnings: ProductWarning[] = [];
  const type = technology || inverterTypeFromName(`${sku ?? ''} ${name}`);
  if (ratedW) {
    const kw = thousands(ratedW);
    const perW = (pricePaise ?? 0) / ratedW;
    const usual = type === 'On-grid' ? L.onGridPaisePerW : L.storagePaisePerW;
    warnings.push(
      ...when(perW > 0 && outside(perW, usual), () => warn('inverter_price', { kw })),
      ...when(outside(ratedW, L.inverterW), () => warn('inverter_size', { kw })),
      ...when(phase === 'single' && ratedW > L.singlePhaseW, () =>
        warn('single_phase_size', { kw }),
      ),
      ...nameSize(name, KW, ratedW, 'kW', 0.01),
    );
  }
  const saysPhase = ONE_PHASE.test(name) ? 'single' : THREE_PHASE.test(name) ? 'three' : null;
  const saysType = named(name, TYPES)?.[0];
  return [
    ...warnings,
    ...when(Boolean(saysPhase && phase && saysPhase !== phase), () => warn('name_phase')),
    ...when(Boolean(saysType && technology && saysType !== technology), () =>
      warn('name_type', { named: saysType ?? '', type: technology ?? '' }),
    ),
    ...efficiency(product.efficiencyBp, L.inverterEfficiencyBp),
  ];
}

function batteryWarnings({ ratedW, capacityWh }: WarnedProduct, name: string): ProductWarning[] {
  return [
    ...when(Boolean(ratedW && outside(ratedW, L.batteryW)), () =>
      warn('battery_power', { kw: thousands(ratedW ?? 0) }),
    ),
    ...when(Boolean(capacityWh && outside(capacityWh, L.batteryWh)), () =>
      warn('battery_size', { kwh: thousands(capacityWh ?? 0) }),
    ),
    // A 5.12 kWh pack is sold as "5 kWh".
    ...(capacityWh ? nameSize(name, KWH, capacityWh, 'kWh', 0.05) : []),
  ];
}

const efficiency = (bp: number | null | undefined, usual: readonly [number, number]) =>
  when(Boolean(bp && outside(bp, usual)), () =>
    warn('efficiency', { percent: String(Number(((bp ?? 0) / 100).toFixed(2))) }),
  );

const plain = (text: string | null | undefined): string =>
  (text ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
const alike = (left: string | null | undefined, right: string | null | undefined): boolean =>
  plain(left) !== '' && plain(left) === plain(right);

const SIZES = ['wattageWp', 'ratedW', 'capacityWh', 'phase'] as const;

/** The same goods under another SKU: size, phase and DCR agree, and the name or the model. */
const isCopy = (product: WarnedProduct, other: WarnedProduct): boolean =>
  !(product.id && product.id === other.id) &&
  product.category === other.category &&
  alike(product.brand, other.brand) &&
  (alike(product.name, other.name) || alike(product.modelNumber, other.modelNumber)) &&
  SIZES.every((key) => (product[key] ?? null) === (other[key] ?? null)) &&
  // Only panels have a DCR choice; on other goods it says nothing.
  (product.category !== 'panel' || (product.dcr ?? null) === (other.dcr ?? null));

/**
 * What looks unusual about a product: a price or size far from what OneOhm sells, a name
 * that says something else, a cost above the price, no GST, or a copy of another product.
 * Never refuses: the person may be right.
 */
export function productWarnings(
  product: WarnedProduct,
  others: readonly WarnedProduct[],
): ProductWarning[] {
  const name = product.name ?? '';
  const { pricePaise, costPaise, taxRateBp } = product;
  const own =
    product.category === 'panel'
      ? panelWarnings(product, name)
      : product.category === 'inverter'
        ? inverterWarnings(product, name)
        : product.category === 'battery'
          ? batteryWarnings(product, name)
          : [];
  const copy = others.find((other) => isCopy(product, other));
  return [
    ...own,
    ...when(pricePaise != null && pricePaise > 0 && (costPaise ?? 0) > pricePaise, () =>
      warn('cost_above_price'),
    ),
    ...when(taxRateBp === 0, () => warn('gst_zero')),
    ...when(copy !== undefined, () => warn('duplicate', { sku: copy?.sku ?? '' })),
  ];
}
