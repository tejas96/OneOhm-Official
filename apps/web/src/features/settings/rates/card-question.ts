import type { CardWarning } from '@oneohm/domain';
import { isSameClick } from '@/lib/forms/same-click';

/** The warnings a save waits on, and who waits for the answer. */
export interface CardQuestion {
  readonly warnings: readonly CardWarning[];
  /** When it appeared. */
  readonly at: number;
  readonly answer: (save: boolean) => void;
}

/**
 * Passes the answer on, unless it comes from the second half of the double click that
 * opened the question: that one lands on a button, or outside, before anybody can read.
 */
export function answerQuestion(question: CardQuestion | null, save: boolean, now: number): void {
  if (question && !isSameClick(question.at, now)) question.answer(save);
}
