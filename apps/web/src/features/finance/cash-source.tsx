'use client';

import { Field, Select } from '@oneohm/design-system/web';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import type { ApiFormState } from '@/lib/forms/use-api-form';

const SOURCES = ['bank', 'owner'] as const;
type Source = (typeof SOURCES)[number];

/**
 * Cash is paid out, or taken to the bank, only when OneOhm holds it. When the server says it is short, this asks
 * where the rest came from, and `body` sends the answer with the next save.
 */
export function useCashSource(method: string, form: Pick<ApiFormState, 'code'>) {
  const [source, setSource] = useState<Source | undefined>(undefined);
  const cash = method === 'cash';
  return {
    shown: cash && (form.code === 'cash_short' || source !== undefined),
    source,
    setSource,
    body: cash && source ? { cashFrom: source } : {},
    clear: () => setSource(undefined),
  };
}

export function CashSourceField({
  cash,
  className,
}: {
  readonly cash: ReturnType<typeof useCashSource>;
  readonly className?: string;
}) {
  const t = useTranslations('finance.cashSource');
  if (!cash.shown) return null;
  return (
    <Field label={t('label')} hint={t('hint')} required className={className ?? ''}>
      <Select
        value={cash.source}
        onValueChange={cash.setSource}
        placeholder={t('pick')}
        options={SOURCES.map((value) => ({ value, label: t(`from.${value}`) }))}
      />
    </Field>
  );
}
