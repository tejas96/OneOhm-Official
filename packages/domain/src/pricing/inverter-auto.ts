import { type InverterPick, inverterFit, suggestInverterMix } from './inverter-picks';
import type { ElectricPhase } from './product-fields';

/** An inverter model the Auto pick can choose from. */
export interface AutoInverterModel {
  readonly id: string;
  readonly ratedW: number;
  readonly pricePaise: number;
  readonly phase: ElectricPhase | null;
  /** A hybrid kit sold with its battery in the price. */
  readonly includesBattery: boolean;
}

/** The array's DC size may be up to this much of the inverters' AC rating. */
const HEADROOM = 1.1;
/** Most units Auto combines; larger systems use the largest models, several times. */
const MAX_UNITS = 5;
/** More AC than this against the array is waste, even when the catalog price is low. */
const MAX_OVERSIZE = 1.5;
/** Above this a site without a recorded phase is taken as three phase. */
const THREE_PHASE_ABOVE_WP = 7000;

/** The models that pass, or all of them when none do. */
const preferred = <T>(models: readonly T[], passes: (model: T) => boolean): readonly T[] => {
  const some = models.filter(passes);
  return some.length > 0 ? some : models;
};

interface Option {
  readonly picks: InverterPick[];
  readonly pricePaise: number;
  readonly units: number;
  readonly ratedW: number;
}

/** Cheaper first, then fewer inverters, then less unused capacity. */
const better = (left: Option, right: Option | null): boolean =>
  right === null ||
  (left.pricePaise - right.pricePaise || left.units - right.units || left.ratedW - right.ratedW) <
    0;

/** One model up to five times, or two models with up to five units together. */
function* combinations(models: readonly AutoInverterModel[]): Generator<Option> {
  const option = (...parts: readonly (readonly [AutoInverterModel, number])[]): Option => ({
    picks: parts.map(([model, quantity]) => ({ productId: model.id, quantity })),
    pricePaise: parts.reduce((sum, [model, quantity]) => sum + model.pricePaise * quantity, 0),
    units: parts.reduce((sum, [, quantity]) => sum + quantity, 0),
    ratedW: parts.reduce((sum, [model, quantity]) => sum + model.ratedW * quantity, 0),
  });
  for (const [index, first] of models.entries())
    for (let count = 1; count <= MAX_UNITS; count += 1) {
      yield option([first, count]);
      for (const second of models.slice(index + 1))
        for (let more = 1; more <= MAX_UNITS - count; more += 1)
          // The larger one is the main inverter.
          yield first.ratedW >= second.ratedW
            ? option([first, count], [second, more])
            : option([second, more], [first, count]);
    }
}

/** How well a set suits the array, 0 best; null when it does not carry it. */
function rankOf(option: Option, capacityWp: number): number | null {
  const carries = option.ratedW * HEADROOM >= capacityWp;
  if (inverterFit(capacityWp, option.ratedW) === 'ok') return carries ? 0 : 1;
  if (!carries) return null;
  return option.ratedW <= capacityWp * MAX_OVERSIZE ? 2 : 3;
}

/**
 * The Auto pick, as in the old app: the cheapest inverters that carry an array of
 * `capacityWp`, on the site's phase. It avoids what the form would warn about: when only too
 * large a set carries the array at 110%, a smaller one still inside the normal range is
 * taken. A kit that already includes a battery is taken only
 * when nothing else is on sale, so that the battery is never charged twice.
 */
export function autoInverters(
  models: readonly AutoInverterModel[],
  capacityWp: number,
  sitePhase: ElectricPhase | null,
): InverterPick[] {
  if (!(capacityWp > 0)) return [];
  const phase = sitePhase ?? (capacityWp > THREE_PHASE_ABOVE_WP ? 'three' : null);
  const rated = preferred(
    models.filter((model) => model.ratedW > 0),
    (model) => model.pricePaise > 0,
  );
  const onPhase = phase ? preferred(rated, (model) => model.phase === phase) : rated;
  const usable = preferred(onPhase, (model) => !model.includesBattery);

  // The cheapest at each rank; the first rank with any wins.
  const ranks: (Option | null)[] = [null, null, null, null];
  for (const option of combinations(usable)) {
    const rank = rankOf(option, capacityWp);
    if (rank !== null && better(option, ranks[rank] ?? null)) ranks[rank] = option;
  }
  const found = ranks.find((option) => option !== null);
  if (found) return found.picks;
  return suggestInverterMix(
    [...usable].sort((left, right) => left.pricePaise - right.pricePaise),
    capacityWp,
    HEADROOM,
  );
}

/**
 * A hybrid inverter sold with its battery, read from its catalog name: "Hybrid- Storage
 * 16Kwh" or "Hybrid- 5kwh", but not "without Storage" or "WS".
 */
export const includesBattery = (name: string): boolean =>
  !/without\s+storage|\bWS\b/i.test(name) && /\bstorage\b|\d\s*kwh\b/i.test(name);
