import type { SubsidyCategory } from '../subsidy/subsidy-rules';

/** The few fields of a panel product the suggestion needs. */
export interface PanelLike {
  readonly id: string;
  readonly active: boolean;
  readonly dcr: boolean;
  readonly pricePaise: number;
}

/** The fields that decide which panel of the other kind stands in for one. */
export interface PanelOfKind {
  readonly id: string;
  readonly brand: string;
  readonly dcr: boolean;
  readonly wattageWp: number | null;
  readonly pricePaise: number;
}

/**
 * The panel to switch to for the other kind (DCR or not): the nearest in wattage, then the
 * same brand, then the cheapest. Many panels share a wattage, so the id settles the rest:
 * the comparison on the server and a tap in the apps must always land on the same panel.
 */
export function panelOfKind<T extends PanelOfKind>(
  panels: readonly T[],
  dcr: boolean,
  from: T | undefined,
): T | undefined {
  const wattage = from?.wattageWp ?? 0;
  const away = (panel: T) => Math.abs((panel.wattageWp ?? 0) - wattage);
  const otherBrand = (panel: T) => Number(panel.brand !== from?.brand);
  return panels
    .filter((panel) => panel.dcr === dcr)
    .sort(
      (a, b) =>
        away(a) - away(b) ||
        otherBrand(a) - otherBrand(b) ||
        a.pricePaise - b.pricePaise ||
        (a.id < b.id ? -1 : 1),
    )[0];
}

/**
 * The panel to start a quotation with: the cheapest active DCR panel where a subsidy is
 * possible (it needs DCR), otherwise the cheapest active non-DCR panel. When no panel is
 * of the wanted kind, the cheapest active panel; null when none is active.
 */
export function suggestPanel<T extends PanelLike>(
  panels: readonly T[],
  category: SubsidyCategory,
): T | null {
  const active = panels.filter((product) => product.active);
  const wantDcr = category !== 'commercial';
  const preferred = active.filter((product) => product.dcr === wantDcr);
  const pool = preferred.length > 0 ? preferred : active;
  return [...pool].sort((left, right) => left.pricePaise - right.pricePaise)[0] ?? null;
}
