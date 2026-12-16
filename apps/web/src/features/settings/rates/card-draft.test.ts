import { describe, expect, it } from 'vitest';
import { keepDraft, rebaseDraft } from './card-draft';

const card = (installation: number, travel = 1_500) => ({ installation, travel });

describe('a rate card draft while the saved card changes', () => {
  it('takes a newer card when nothing is typed', () => {
    const current = { draft: card(4_000), base: card(4_000) };
    expect(keepDraft(current, card(5_555))).toEqual({ draft: card(5_555), base: card(5_555) });
  });

  it('keeps typing when a newer card arrives', () => {
    // The base stays too, so the save carries the old version and is refused.
    const current = { draft: card(4_000, 2_222), base: card(4_000) };
    expect(keepDraft(current, card(5_555))).toBe(current);
  });

  it('a draft equal to what was sent becomes the saved card', () => {
    const sent = card(5_555);
    expect(rebaseDraft({ draft: card(5_555), base: card(4_000) }, sent, card(5_555, 1))).toEqual({
      draft: card(5_555, 1),
      base: card(5_555, 1),
    });
  });

  it('keeps what was typed while a save ran', () => {
    const typed = { draft: card(6_000), base: card(4_000) };
    expect(rebaseDraft(typed, card(5_555), card(5_555))).toEqual({
      draft: card(6_000),
      base: card(5_555),
    });
  });
});
