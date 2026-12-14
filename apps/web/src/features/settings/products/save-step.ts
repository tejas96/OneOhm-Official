import { isSameClick } from '@/lib/forms/same-click';

/**
 * What one press of Save does: show the boxes to fix, show warnings the person has not seen
 * yet, ignore the second half of a double click, or save. `warnings` and `shown` are the
 * warnings as text, so any change in them asks again.
 */
export function saveStep(input: {
  readonly problems: number;
  readonly warnings: string;
  readonly shown: string | null;
  readonly shownAt: number;
  readonly now: number;
}): 'problems' | 'warn' | 'wait' | 'save' {
  if (input.problems > 0) return 'problems';
  if (input.warnings === '') return 'save';
  if (input.warnings !== input.shown) return 'warn';
  return isSameClick(input.shownAt, input.now) ? 'wait' : 'save';
}
