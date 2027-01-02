import { includesBattery } from './inverter-auto';
import { inverterFit } from './inverter-picks';
import {
  dcCapacityWp,
  type InverterRow,
  inverterKind,
  rowsTotalW,
  runsBattery,
} from './inverter-rows';
import { type ElectricPhase, phaseMismatch } from './product-fields';
import type { QuoteProduct, QuoteSystemType } from './quote-product';

/** What looks wrong about the system picked. Sales may have a reason, so nothing blocks. */
export type SystemWarning =
  | { readonly kind: 'overLoad'; readonly capacityWp: number; readonly loadW: number }
  | {
      readonly kind: 'phaseMismatch';
      readonly product: QuoteProduct;
      readonly inverter: ElectricPhase;
      readonly site: ElectricPhase;
    }
  | { readonly kind: 'gridOnly' | 'tooSmall' | 'tooLarge' | 'noBattery' }
  | { readonly kind: 'batteryTwice'; readonly product: QuoteProduct };

const picked = (rows: readonly InverterRow[], catalog: readonly QuoteProduct[]): QuoteProduct[] => [
  ...new Set(rows.flatMap((row) => catalog.find((product) => product.id === row.productId) ?? [])),
];

/** The inverters against the panels, the site and the battery. */
export function inverterWarnings(
  rows: readonly InverterRow[],
  catalog: readonly QuoteProduct[],
  system: {
    readonly capacityWp: number;
    readonly needsBattery: boolean;
    readonly sitePhase: ElectricPhase | null;
  },
): SystemWarning[] {
  const products = picked(rows, catalog);
  const fit = inverterFit(system.capacityWp, rowsTotalW(rows, catalog));
  return [
    ...products.flatMap((product): SystemWarning[] =>
      product.phase && system.sitePhase && phaseMismatch(product.phase, system.sitePhase)
        ? [
            {
              kind: 'phaseMismatch',
              product,
              inverter: product.phase,
              site: system.sitePhase,
            },
          ]
        : [],
    ),
    ...(system.needsBattery && products.some((product) => !runsBattery(inverterKind(product)))
      ? [{ kind: 'gridOnly' } as const]
      : []),
    ...(fit === 'small' ? [{ kind: 'tooSmall' } as const] : []),
    ...(fit === 'large' ? [{ kind: 'tooLarge' } as const] : []),
  ];
}

/** A hybrid or off-grid system: no battery at all, or one in the kit and one more added. */
export function batteryWarnings(
  rows: readonly InverterRow[],
  catalog: readonly QuoteProduct[],
  system: { readonly systemType: QuoteSystemType; readonly batteryProductId: string | null },
): SystemWarning[] {
  if (system.systemType === 'on_grid') return [];
  const products = picked(rows, catalog);
  const kit = products.find((product) => includesBattery(product.name));
  if (system.batteryProductId) return kit ? [{ kind: 'batteryTwice', product: kit }] : [];
  return kit ? [] : [{ kind: 'noBattery' }];
}

/** The panels against the load the DISCOM sanctioned for the site. */
export function loadWarnings(
  capacityWp: number,
  sanctionedLoadW: number | null | undefined,
): SystemWarning[] {
  const loadW = sanctionedLoadW ?? 0;
  return loadW > 0 && capacityWp > loadW ? [{ kind: 'overLoad', capacityWp, loadW }] : [];
}

/** The system picked on a quotation form, as far as the warnings need it. */
export interface PickedSystem {
  readonly systemType: QuoteSystemType;
  /** The size as typed, in kW. */
  readonly targetKw: string;
  readonly panelProductId: string | null;
  readonly inverters: readonly InverterRow[];
  readonly batteryProductId: string | null;
}

/** Everything the system fields warn about, in their order, for the pop-up before saving. */
export function systemWarnings(
  state: PickedSystem,
  catalog: {
    readonly panels: readonly QuoteProduct[];
    readonly inverters: readonly QuoteProduct[];
  },
  site:
    | { readonly phase: ElectricPhase | null; readonly sanctionedLoadW: number | null }
    | undefined,
): SystemWarning[] {
  const capacityWp = dcCapacityWp(
    state.targetKw,
    catalog.panels.find((panel) => panel.id === state.panelProductId),
  );
  return [
    ...loadWarnings(capacityWp, site?.sanctionedLoadW),
    ...inverterWarnings(state.inverters, catalog.inverters, {
      capacityWp,
      needsBattery: state.systemType !== 'on_grid',
      sitePhase: site?.phase ?? null,
    }),
    ...batteryWarnings(state.inverters, catalog.inverters, state),
  ];
}
