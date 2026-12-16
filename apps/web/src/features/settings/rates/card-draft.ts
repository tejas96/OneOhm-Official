import { hasUnsaved } from '@/lib/forms/unsaved';

/** What a person sees in a form, and the saved card it was opened with. */
export interface Draft<T> {
  readonly draft: T;
  readonly base: T;
}

/**
 * A newer card arrived (the app reloads when its window gets focus). With nothing typed the
 * form follows it; typing stays with its old base, so the save is refused, not hidden.
 */
export const keepDraft = <T>(current: Draft<T>, incoming: T): Draft<T> =>
  hasUnsaved(current.draft, current.base) ? current : { draft: incoming, base: incoming };

/** After a save the saved card is the base; what was typed while it ran stays. */
export const rebaseDraft = <T>(current: Draft<T>, sent: T, saved: T): Draft<T> => ({
  draft: hasUnsaved(current.draft, sent) ? current.draft : saved,
  base: saved,
});
