'use client';

import type { Product } from '@oneohm/api-contracts';
import { Field, Input, Select, Textarea } from '@oneohm/design-system/web';
import { isProductCategory, PRODUCT_CATEGORIES, PRODUCT_FIELD_LIMITS } from '@oneohm/domain';
import { useTranslations } from 'next-intl';
import type { BoxesProps } from './product-boxes';
import { changeCategory, type ProductDraft } from './product-draft';

/**
 * The category first, because every other box follows from it; then what the product is
 * called. Services are not goods: the hint points to where their price lives.
 */
export function ProductBasicFields({
  draft,
  set,
  errors,
  product,
  onCategory,
}: BoxesProps & {
  readonly product: Product | null;
  readonly onCategory: (draft: ProductDraft) => void;
}) {
  const t = useTranslations('settings.products.dialog');
  const categoryT = useTranslations('settings.products.categories');
  const service = !isProductCategory(draft.category);
  return (
    <>
      <Field
        label={t('category')}
        error={errors.category}
        hint={t.rich('categoryHint', {
          // In a new tab, so what is typed here is not lost.
          link: (words) => (
            <a
              href="/settings?tab=rates"
              target="_blank"
              rel="noreferrer"
              className="text-accent hover:underline"
            >
              {words}
            </a>
          ),
        })}
      >
        <Select
          value={draft.category}
          disabled={service}
          onValueChange={(value) =>
            isProductCategory(value) && onCategory(changeCategory(draft, value, product))
          }
          options={[...PRODUCT_CATEGORIES, ...(service ? [draft.category] : [])].map((value) => ({
            value,
            label: categoryT(value),
          }))}
        />
      </Field>
      <Field label={t('name')} error={errors.name} required>
        <Input value={draft.name} onChange={(event) => set('name', event.target.value)} />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t('brand')} error={errors.brand} required>
          <Input value={draft.brand} onChange={(event) => set('brand', event.target.value)} />
        </Field>
        <Field label={t('sku')} error={errors.sku} required>
          <Input
            value={draft.sku}
            onChange={(event) => set('sku', event.target.value)}
            className="font-mono uppercase"
          />
        </Field>
      </div>
      <Field label={t('modelNumber')} hint={t('modelNumberHint')} error={errors.modelNumber}>
        <Input
          value={draft.modelNumber ?? ''}
          maxLength={PRODUCT_FIELD_LIMITS.modelNumber}
          className="font-mono"
          onChange={(event) => set('modelNumber', event.target.value || null)}
        />
      </Field>
      <Field label={t('description')} hint={t('descriptionHint')} error={errors.description}>
        <Textarea
          rows={2}
          value={draft.description ?? ''}
          maxLength={PRODUCT_FIELD_LIMITS.description}
          onChange={(event) => set('description', event.target.value || null)}
        />
      </Field>
    </>
  );
}
