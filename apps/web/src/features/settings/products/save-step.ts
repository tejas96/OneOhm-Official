/** A second press sooner than this is the same click, not an answer to the warnings. */
const READ_MS = 1_000;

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
  return input.now - input.shownAt < READ_MS ? 'wait' : 'save';
}
