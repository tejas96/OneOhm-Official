'use client';

import type { RateCardSettings, RateCardValues } from '@oneohm/api-contracts';
import { type SetStateAction, useEffect, useState } from 'react';
import { type Draft, keepDraft, rebaseDraft } from './card-draft';

interface CardDraft extends Draft<RateCardValues> {
  /** The saved card the draft started from; its version goes along with the save. */
  readonly settings: RateCardSettings;
}

const started = (settings: RateCardSettings): CardDraft => ({
  draft: settings.rates,
  base: settings.rates,
  settings,
});

/**
 * The rate card as one page edits it. It follows the saved card until something is typed;
 * after that it keeps the typing and the card it started from (see `keepDraft`).
 */
export function useCardDraft(settings: RateCardSettings) {
  const [state, setState] = useState(() => started(settings));
  useEffect(
    () =>
      setState((current) => {
        const next = keepDraft<RateCardValues>(current, settings.rates);
        return next === current ? current : { ...next, settings };
      }),
    [settings],
  );
  return {
    draft: state.draft,
    base: state.settings,
    setDraft: (change: SetStateAction<RateCardValues>) =>
      setState((current) => ({
        ...current,
        draft: typeof change === 'function' ? change(current.draft) : change,
      })),
    /** After a save: what was typed while it ran stays. */
    rebase: (saved: RateCardSettings, sent: RateCardValues) =>
      setState((current) => ({ ...rebaseDraft(current, sent, saved.rates), settings: saved })),
    /** Drops the typing and starts from this card. */
    restart: (latest: RateCardSettings) => setState(started(latest)),
  };
}
