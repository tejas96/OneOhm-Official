import type { GuideProgressInput } from '@oneohm/api-contracts';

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

export interface Answers {
  readonly doneStepIds: readonly string[];
  readonly helpful: boolean | null;
}

/**
 * Ticks show before the server has them. This keeps what the server surely has, and gives it
 * back when the last save on its way is done: the screen then shows that and nothing else.
 */
export function createKeeper() {
  let sure: Answers = { doneStepIds: [], helpful: null };
  let waiting = 0;
  const settled = () => {
    waiting -= 1;
    return waiting === 0 ? sure : null;
  };
  return {
    /** Before a save goes out; `shown` is on the screen now. */
    sending(shown: Answers) {
      if (waiting === 0) sure = { doneStepIds: shown.doneStepIds, helpful: shown.helpful };
      waiting += 1;
    },
    saved(body: GuideProgressInput) {
      sure = {
        doneStepIds: body.doneStepIds ?? sure.doneStepIds,
        helpful: body.helpful === undefined ? sure.helpful : body.helpful,
      };
      return settled();
    },
    failed: settled,
  };
}
