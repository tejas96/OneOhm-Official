'use client';

import type { Product, RateCardValues } from '@oneohm/api-contracts';
import { Field, Select } from '@oneohm/design-system/web';
import { productFitsRate } from '@oneohm/domain';
import { formatInr } from '@oneohm/shared';
import { useTranslations } from 'next-intl';
import { NumberInput } from '../number-input';
import { CostSteps } from './cost-steps';

type RateLine = RateCardValues['rateLines'][number];
/** A rate line as typed: the price and cost of a new one start empty. */
export type LineDraft = Omit<RateLine, 'pricePaise' | 'costPaise'> & {
  readonly pricePaise: number | null;
  readonly costPaise: number | null;
};
export type SetLine = <K extends keyof LineDraft>(key: K, value: LineDraft[K]) => void;

const NONE = 'none';

/**
 * What a rate costs: the catalog price of the product it sells, or its own price and cost.
 * Only products of the same kind, counted in the same unit, are offered.
 */
export function RateLinePrice({
  draft,
  set,
  stock,
  product,
  products,
  byCost,
  error,
}: {
  readonly draft: LineDraft;
  readonly set: SetLine;
  /** A kind of thing the store holds, so it may be a catalog product. */
  readonly stock: boolean;
  readonly product: Product | undefined;
  readonly products: readonly Product[];
  /** Prices follow from cost plus margin, so a typed price is never read. */
  readonly byCost: boolean;
  readonly error: (field: string) => string | undefined;
}) {
  const t = useTranslations('costing.lines.sheet');
  const fitting = products.filter(
    (entry) =>
      entry.id === draft.productId || (entry.active && productFitsRate(draft, entry) === 'ok'),
  );
  return (
    <>
      {stock && (
        <Field label={t('product')} hint={t('productHint')} error={error('productId')}>
          <Select
            value={draft.productId ?? NONE}
            onValueChange={(value) => set('productId', value === NONE ? null : value)}
            options={[
              { value: NONE, label: t('noProduct') },
              ...fitting.map((entry) => ({
                value: entry.id,
                label: `${entry.name} · ${entry.sku}`,
              })),
            ]}
          />
        </Field>
      )}
      {stock && product ? (
        <p className="rounded-lg bg-sunken px-3 py-2.5 type-body-sm text-ink-muted">
          {t('catalogPrice', {
            price: formatInr(product.pricePaise),
            cost: formatInr(product.costPaise),
            unit: product.unit,
          })}
        </p>
      ) : (
        <>
          <div className="grid gap-5 sm:grid-cols-2">
            {!byCost && (
              <Field label={t('price')} error={error('pricePaise')} required>
                <NumberInput
                  unit="paise"
                  value={draft.pricePaise}
                  onValueChange={(value) => set('pricePaise', value)}
                />
              </Field>
            )}
            <Field
              label={t('cost')}
              hint={byCost ? t('costOnly') : undefined}
              error={error('costPaise')}
              required={byCost}
            >
              <NumberInput
                unit="paise"
                value={draft.costPaise}
                onValueChange={(value) => set('costPaise', value)}
              />
            </Field>
          </div>
          <CostSteps
            steps={draft.steps ?? []}
            onChange={(steps) => set('steps', steps)}
            error={error}
          />
        </>
      )}
    </>
  );
}
