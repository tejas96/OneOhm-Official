import { CABLE_ROUTES } from './costing-card';

/** One cable run as a quotation's site detail holds it. */
export interface EditableRun {
  readonly kind: (typeof CABLE_ROUTES)[number];
  readonly cable?: string | undefined;
  readonly routing?: string | null | undefined;
  readonly floor?: number | null | undefined;
  readonly acrossM: number;
  readonly upM: number;
  readonly runs: number;
}

/** Drops parts left empty, so an untouched detail stays "site-type defaults" (null). */
export function cleanedDetail<T extends object>(detail: T): T | null {
  const entries = Object.entries(detail).filter(([, value]) => value !== undefined && value !== '');
  return entries.length === 0 ? null : (Object.fromEntries(entries) as T);
}

const asInput = (run: EditableRun): EditableRun => ({
  kind: run.kind,
  cable: run.cable,
  routing: run.routing,
  floor: run.floor,
  acrossM: run.acrossM,
  upM: run.upM,
  runs: run.runs,
});

/**
 * The runs to edit: the ones this quotation measured, then the engine's estimate for every
 * kind (DC, AC, earthing) it did not measure. Always DC, AC, earthing: a row that becomes
 * measured while someone types in it must not change places under the cursor.
 */
export function runsToEdit(
  measured: readonly EditableRun[],
  used: readonly EditableRun[],
): { readonly runs: EditableRun[]; readonly assumed: EditableRun[] } {
  const kinds = new Set(measured.map((run) => run.kind));
  const assumed = used.filter((run) => !kinds.has(run.kind)).map(asInput);
  const runs = [...measured, ...assumed].sort(
    (left, right) => CABLE_ROUTES.indexOf(left.kind) - CABLE_ROUTES.indexOf(right.kind),
  );
  return { runs, assumed };
}

/**
 * What to keep after an edit: a kind with any changed run is measured as a whole; kinds left
 * as the engine estimated them stay out of the quotation. Undefined when nothing is measured.
 */
export function measuredRuns(
  next: readonly EditableRun[],
  assumed: readonly EditableRun[],
): EditableRun[] | undefined {
  const untouched = (run: EditableRun) =>
    assumed.some((entry) => JSON.stringify(entry) === JSON.stringify(run));
  const kinds = new Set(next.filter((run) => !untouched(run)).map((run) => run.kind));
  const measured = next.filter((run) => kinds.has(run.kind));
  return measured.length > 0 ? measured : undefined;
}
