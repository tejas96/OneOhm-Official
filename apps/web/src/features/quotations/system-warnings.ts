import type { Product } from '@oneohm/api-contracts';
import { type ElectricPhase, includesBattery, inverterFit, phaseMismatch } from '@oneohm/domain';
import { type InverterRow, inverterKind, rowsTotalW, runsBattery } from './inverter-rows-state';

/** What looks wrong about the system picked. Sales may have a reason, so nothing blocks. */
export type SystemWarning =
  | { readonly kind: 'overLoad'; readonly capacityWp: number; readonly loadW: number }
  | {
      readonly kind: 'phaseMismatch';
      readonly product: Product;
      readonly inverter: ElectricPhase;
      readonly site: ElectricPhase;
    }
  | { readonly kind: 'gridOnly' | 'tooSmall' | 'tooLarge' | 'noBattery' }
  | { readonly kind: 'batteryTwice'; readonly product: Product };

const picked = (rows: readonly InverterRow[], catalog: readonly Product[]): Product[] => [
  ...new Set(rows.flatMap((row) => catalog.find((product) => product.id === row.productId) ?? [])),
];

/** The inverters against the panels, the site and the battery. */
export function inverterWarnings(
  rows: readonly InverterRow[],
  catalog: readonly Product[],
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
  catalog: readonly Product[],
  system: { readonly systemType: string; readonly batteryProductId: string | null },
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
