import { dcCapacityWp } from './inverter-rows';
import type { QuoteProduct } from './quote-product';

/** The sizes the API takes, in watts. */
export const SIZE_WP = { min: 500, max: 2_000_000 } as const;

type Panel = Pick<QuoteProduct, 'wattageWp'> | undefined;

/** How many whole panels a typed size comes to; null until both are known. */
export function panelCountFor(targetKw: string, panel: Panel): number | null {
  const capacityWp = dcCapacityWp(targetKw, panel);
  return capacityWp > 0 && panel?.wattageWp ? capacityWp / panel.wattageWp : null;
}

/** The size that is exactly that many panels, as typed text in kW. */
export const sizeForPanels = (count: number, panel: Panel): string =>
  String((count * (panel?.wattageWp ?? 0)) / 1000);

/** The fewest and most of this panel a quotation can have. */
export function panelLimits(panel: Panel): { readonly min: number; readonly max: number } {
  const wattage = panel?.wattageWp;
  if (!wattage) return { min: 1, max: 1 };
  return { min: Math.ceil(SIZE_WP.min / wattage), max: Math.floor(SIZE_WP.max / wattage) };
}

/**
 * The state after picking another panel: a count set by hand stays and the size follows it;
 * a typed size stays and the count follows that.
 */
export function withPanel(
  state: { readonly panelCount: number | null },
  panel: QuoteProduct,
): {
  readonly panelProductId: string;
  readonly panelChosen: true;
  readonly panelCount: number | null;
  readonly targetKw?: string;
} {
  const pick = { panelProductId: panel.id, panelChosen: true } as const;
  if (state.panelCount === null || !panel.wattageWp) return { ...pick, panelCount: null };
  const { min, max } = panelLimits(panel);
  const panelCount = Math.min(max, Math.max(min, state.panelCount));
  return { ...pick, panelCount, targetKw: sizeForPanels(panelCount, panel) };
}

/**
 * The size in watts with another panel in place of the one picked: as `withPanel`, so a
 * comparison shows the price a switch will give.
 */
export function targetWpWith(
  size: { readonly targetWp: number; readonly panelCount?: number | null | undefined },
  panel: QuoteProduct,
): number {
  const { targetKw } = withPanel({ panelCount: size.panelCount ?? null }, panel);
  return targetKw === undefined ? size.targetWp : Math.round(Number(targetKw) * 1000);
}
