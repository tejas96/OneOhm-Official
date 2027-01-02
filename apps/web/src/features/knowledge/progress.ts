/** Ticks a step, or takes the tick away. */
export function toggleStep(done: readonly string[], id: string): string[] {
  return done.includes(id) ? done.filter((step) => step !== id) : [...done, id];
}

export interface GuideProgress {
  readonly done: number;
  readonly total: number;
  readonly percent: number;
}

/** How far the person is. A tick on a step that was removed since does not count. */
export function progressOf(
  steps: readonly { readonly id: string }[],
  done: readonly string[],
): GuideProgress {
  const ticked = steps.filter((step) => done.includes(step.id)).length;
  const total = steps.length;
  return { done: ticked, total, percent: total === 0 ? 0 : Math.round((ticked / total) * 100) };
}
