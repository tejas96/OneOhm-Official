import { MAX_INVERTERS_PER_MODEL } from './inverter-picks';
import type { InverterRow } from './inverter-rows';

/** What the API takes; outside this the form says so at the box instead of hiding the price. */
export const SIZE_KW = { min: 0.5, max: 2000 } as const;
export const MAX_FLOORS = 40;
export const MAX_DISTANCE_KM = 1000;

export type BuilderProblem =
  | 'size'
  | 'floors'
  | 'distance'
  | 'inverters'
  | 'discount'
  | 'households'
  | 'cable';

interface TypedNumbers {
  readonly targetKw: string;
  readonly floors: string;
  readonly distanceKm: string;
  readonly discountRupees: string;
  readonly households: string;
  readonly subsidyCategory: string;
  readonly inverters: readonly InverterRow[];
  readonly structureType: string;
  readonly dcCableMeters: string;
  readonly acCableMeters: string;
}

/** A ground mount has no floors to climb: its floors are neither asked for nor checked. */
export const hasFloors = (structureType: string): boolean => structureType !== 'ground_mount';

/** A whole number from `min` to `max`, as typed. */
const wholeIn = (text: string, min: number, max: number) => {
  const value = Number(text);
  return text.trim() !== '' && Number.isInteger(value) && value >= min && value <= max;
};

/**
 * The typed numbers that cannot be right, keyed like the API's fields (QA A-30). A box still
 * empty at the start (the size) is not a mistake yet; the ones that open filled are.
 */
export function builderProblems(state: TypedNumbers): Readonly<Record<string, BuilderProblem>> {
  const problems: Record<string, BuilderProblem> = {};
  const kw = Number(state.targetKw);
  if (state.targetKw.trim() && !(kw >= SIZE_KW.min && kw <= SIZE_KW.max))
    problems.targetWp = 'size';
  if (hasFloors(state.structureType) && !wholeIn(state.floors, 0, MAX_FLOORS))
    problems.floors = 'floors';
  if (!wholeIn(state.distanceKm, 0, MAX_DISTANCE_KM)) problems.distanceKm = 'distance';
  if (state.inverters.some((row) => !wholeIn(row.quantity, 1, MAX_INVERTERS_PER_MODEL)))
    problems.inverters = 'inverters';
  if (state.discountRupees.trim() && !(Number(state.discountRupees) >= 0))
    problems.discountPaise = 'discount';
  if (
    state.subsidyCategory === 'society' &&
    state.households.trim() &&
    !wholeIn(state.households, 1, 100_000)
  )
    problems.households = 'households';
  for (const field of ['dcCableMeters', 'acCableMeters'] as const)
    if (state[field].trim() && !(Number(state[field]) > 0)) problems[field] = 'cable';
  return problems;
}
