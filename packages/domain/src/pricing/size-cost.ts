import type { CostingCard, RateLine } from './costing-card';

/** How many size rows a rate may hold. */
export const MAX_COST_STEPS = 20;

/** What a rate costs for a size: the highest row it reaches, else the rate's own cost. */
export function costForSize(
  line: Pick<RateLine, 'costPaise' | 'steps'>,
  capacityWp: number,
): number {
  const reached = (line.steps ?? []).filter((step) => step.fromWp <= capacityWp);
  return reached.length === 0
    ? line.costPaise
    : reached.reduce((best, step) => (step.fromWp > best.fromWp ? step : best)).costPaise;
}

/** The card with every rate at its cost for this size; a rate that sells a product keeps its cost. */
export function withSizeCosts(card: CostingCard, capacityWp: number): CostingCard {
  if (!card.rateLines.some((line) => line.steps?.length && !line.productId)) return card;
  return {
    ...card,
    rateLines: card.rateLines.map((line) => {
      const { steps, ...plain } = line;
      if (!steps?.length || line.productId) return line;
      return { ...plain, costPaise: costForSize(line, capacityWp) };
    }),
  };
}
