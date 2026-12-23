import type { CostingCard } from './costing-card';

/** The target margin for systems from this size up. */
export interface MarginStep {
  readonly fromWp: number;
  readonly marginBp: number;
}

/** How many size rows a card may hold. */
export const MAX_MARGIN_STEPS = 10;

/** Whole panels for a size, and the size they really make. */
export function panelArray(targetWp: number, panelWp: number) {
  const moduleCount = Math.max(1, Math.ceil(targetWp / panelWp));
  return { moduleCount, capacityWp: moduleCount * panelWp };
}

/** The target margin for a size: the highest row it reaches, else the card's own margin. */
export function marginForSize(pricing: CostingCard['pricing'], capacityWp: number): number {
  const reached = (pricing.steps ?? []).filter((step) => step.fromWp <= capacityWp);
  const top = reached.reduce<MarginStep | null>(
    (best, step) => (best === null || step.fromWp > best.fromWp ? step : best),
    null,
  );
  return top?.marginBp ?? pricing.marginBp;
}

/**
 * The card with the one margin this size sells at. Quotations are priced with it and save
 * it, so a survey that changes the size never changes the margin the customer accepted.
 */
export function withSizeMargin(card: CostingCard, capacityWp: number): CostingCard {
  const { steps, ...pricing } = card.pricing;
  if (!steps) return card;
  return { ...card, pricing: { ...pricing, marginBp: marginForSize(card.pricing, capacityWp) } };
}
