'use client';

import { GST_RATES_BP, type Product } from '@oneohm/api-contracts';
import { Field, Input } from '@oneohm/design-system/web';
import { asUnit, CATEGORY_UNITS, isProductCategory, type Unit } from '@oneohm/domain';
import { useTranslations } from 'next-intl';
import { UnitSelect } from '@/components/unit-select';
import { NumberInput } from '../number-input';
import { type BoxesProps, ChoiceBox } from './product-boxes';
import type { ProductDraft } from './product-draft';

/**
 * The units to choose from: those of the category, and the saved unit while the product
 * keeps its category, so a wrong old unit can be seen and changed.
 */
function unitsFor(draft: ProductDraft, product: Product | null): readonly Unit[] {
  if (!isProductCategory(draft.category)) return [draft.unit];
  const usual = CATEGORY_UNITS[draft.category];
  const saved = product?.category === draft.category ? asUnit(product.unit) : null;
  return saved && !usual.includes(saved) ? [...usual, saved] : usual;
}

/** What one price is for: a panel, a piece, a metre. */
const priceKey = ({ category, unit }: ProductDraft) =>
  category === 'panel' || category === 'inverter' || category === 'battery'
    ? category
    : unit === 'nos'
      ? 'piece'
      : 'unit';

/** Rupees per watt of a panel or inverter, the number people know by heart. */
function perWatt({ category, wattageWp, ratedW, pricePaise }: ProductDraft): string | null {
  const watts = category === 'panel' ? wattageWp : category === 'inverter' ? ratedW : null;
  return watts && pricePaise ? (pricePaise / watts / 100).toFixed(2) : null;
}

/** Unit, selling price, cost, GST and the code printed on tax invoices. */
export function ProductPriceFields({
  draft,
  set,
  errors,
  product,
}: BoxesProps & { readonly product: Product | null }) {
  const t = useTranslations('settings.products.dialog');
  const service = !isProductCategory(draft.category);
  const units = unitsFor(draft, product);
  const rate = perWatt(draft);
  return (
    <div className="grid gap-5 border-t border-hairline pt-5 sm:grid-cols-2">
      {(service || units.length > 1) && (
        <Field label={t('unit')} error={errors.unit} className="sm:col-span-2">
          <UnitSelect
            value={draft.unit}
            onValueChange={(unit) => set('unit', unit)}
            label={t('unit')}
            units={units}
            disabled={service}
          />
        </Field>
      )}
      <Field
        label={t(`priceOf.${priceKey(draft)}`, { unit: draft.unit })}
        hint={rate ? t('perWatt', { perWatt: rate }) : undefined}
        error={errors.pricePaise}
        required
      >
        <NumberInput
          unit="paise"
          value={draft.pricePaise}
          onValueChange={(value) => set('pricePaise', value)}
        />
      </Field>
      <Field
        label={t(`costOf.${priceKey(draft)}`, { unit: draft.unit })}
        hint={t('costHint')}
        error={errors.costPaise}
      >
        <NumberInput
          unit="paise"
          value={draft.costPaise}
          onValueChange={(value) => set('costPaise', value)}
        />
      </Field>
      <ChoiceBox
        label={t('taxRate')}
        hint={t('taxHint')}
        error={errors.taxRateBp}
        placeholder={t('taxPick')}
        value={draft.taxRateBp === null ? null : String(draft.taxRateBp)}
        onChoose={(value) => set('taxRateBp', Number(value))}
        options={GST_RATES_BP.map((bp) => ({ value: String(bp), label: `${bp / 100}%` }))}
      />
      <Field label={t('hsnSac')} hint={t('hsnSacHint')} error={errors.hsnSac}>
        <Input
          value={draft.hsnSac ?? ''}
          inputMode="numeric"
          maxLength={8}
          className="font-mono"
          onChange={(event) => set('hsnSac', event.target.value.trim() || null)}
        />
      </Field>
    </div>
  );
}
