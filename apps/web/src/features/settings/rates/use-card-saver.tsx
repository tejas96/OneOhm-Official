'use client';

import type { Product, RateCardSettings, RateCardValues } from '@oneohm/api-contracts';
import { useToast } from '@oneohm/design-system/web';
import {
  type CardWarning,
  type CostingCard,
  newCardWarnings,
  withCatalogPrices,
} from '@oneohm/domain';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { STRUCTURE_KINDS_KEY } from '@/features/quotations/structure-kinds';
import { api, expectStatus } from '@/lib/api/api-client';
import { hasUnsaved } from '@/lib/forms/unsaved';
import { useApiForm } from '@/lib/forms/use-api-form';
import { useFocusReturn } from '@/lib/forms/use-focus-return';
import { allProductsQuery, SETTINGS_KEYS } from '../use-settings';
import type { CardQuestion } from './card-question';
import { CardSaveDialog } from './card-save-dialog';

/** The warnings this change adds, with every linked rate judged by its product. */
function warningsOf(
  next: RateCardValues,
  before: RateCardValues,
  products: readonly Product[],
): CardWarning[] {
  const priced = (card: RateCardValues) => withCatalogPrices(card as CostingCard, products);
  const productsWithoutCost = products.filter(
    ({ active, costPaise, category }) =>
      active && costPaise === 0 && ['panel', 'inverter', 'battery'].includes(category),
  ).length;
  return newCardWarnings(priced(next), priced(before), { productsWithoutCost });
}

/**
 * Saves the whole costing card from any part of Settings → Rates. Each sheet or section
 * edits its own part of the card and saves; the card stays one document, so quotations
 * can snapshot exactly what they were priced with.
 *
 * `base` is the card the form was opened with: the API refuses the save when somebody else
 * saved since (`stale`). New warnings are asked first; render `dialog` inside the form.
 */
export function useCardSaver() {
  const t = useTranslations('costing.stale');
  const settingsT = useTranslations('settings');
  const toast = useToast();
  const queryClient = useQueryClient();
  const form = useApiForm();
  const [question, setQuestion] = useState<CardQuestion | null>(null);
  const waiting = useRef(false);
  const focus = useFocusReturn();
  const stale = form.code === 'stale';

  useEffect(() => {
    if (stale) void queryClient.invalidateQueries({ queryKey: SETTINGS_KEYS.rateCard });
  }, [stale, queryClient]);

  const confirmed = async (warnings: readonly CardWarning[]): Promise<boolean> => {
    if (warnings.length === 0) return true;
    const save = await new Promise<boolean>((answer) =>
      setQuestion({ warnings, at: Date.now(), answer }),
    );
    setQuestion(null);
    if (!save) focus.giveBack();
    return save;
  };

  const save = async (
    next: RateCardValues,
    base: RateCardSettings,
  ): Promise<RateCardSettings | undefined> => {
    if (waiting.current) return undefined;
    // Nothing typed: another version would only refuse somebody else's save. The starter
    // card is saved as it is to make it OneOhm's own.
    if (!base.starter && !hasUnsaved(next, base.rates)) {
      toast({ title: settingsT('saved'), tone: 'success' });
      return base;
    }
    waiting.current = true;
    // Now: the Save button lets go of the focus while it works.
    focus.keep();
    try {
      // Without the products a missing cost would go unseen, so their error stops the save.
      const products = await form.run(() => queryClient.ensureQueryData(allProductsQuery));
      if (!products || !(await confirmed(warningsOf(next, base.rates, products)))) return undefined;
      return await form.run(
        () =>
          expectStatus(
            api.catalog.updateRateCard({ query: { cardVersion: base.version }, body: next }),
            200,
          ),
        (result) => {
          queryClient.setQueryData(SETTINGS_KEYS.rateCard, result);
          void queryClient.invalidateQueries({ queryKey: STRUCTURE_KINDS_KEY });
          toast({ title: settingsT('saved'), reference: result.name, tone: 'success' });
        },
      );
    } finally {
      waiting.current = false;
    }
  };

  const error = stale ? t('message') : form.error;
  return {
    save,
    form,
    stale,
    error,
    /** For a sheet: it keeps the card it was opened with, so it must be opened again. */
    sheetError: stale ? `${t('message')} ${t('reopen')}` : error,
    dialog: <CardSaveDialog question={question} />,
  };
}

/** A short name for a new rate line from its label: lower case, underscores, unique. */
export function keyFor(label: string, taken: readonly string[]): string {
  const base =
    label
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .replace(/^(\d)/, 'r_$1')
      .slice(0, 32) || 'rate';
  const safe = /^(panel|inverter|battery|structure|transport|extra_\d+)$/.test(base)
    ? `${base}_rate`
    : base;
  let key = safe.length < 2 ? `${safe}_rate` : safe;
  for (let n = 2; taken.includes(key); n += 1) key = `${safe}_${n}`;
  return key;
}
