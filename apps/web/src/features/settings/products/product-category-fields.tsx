'use client';

import type { ProductInput } from '@oneohm/api-contracts';
import { Field, Input, Select, Textarea } from '@oneohm/design-system/web';
import { ELECTRIC_PHASES, PRODUCT_FIELD_LIMITS } from '@oneohm/domain';
import { useTranslations } from 'next-intl';
import { NumberInput } from '../number-input';

type Set = <K extends keyof ProductInput>(key: K, value: ProductInput[K]) => void;

interface FieldsProps {
  readonly draft: ProductInput;
  readonly set: Set;
  readonly errors: Readonly<Record<string, string>>;
}

/** Model number (printed on quotations) and a short description (picker hint only). */
export function ProductModelFields({ draft, set, errors }: FieldsProps) {
  const t = useTranslations('settings.products.dialog');
  return (
    <>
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

/** Panels: the batch wattage range and the maker's performance warranty. */
export function PanelRangeFields({ draft, set, errors }: FieldsProps) {
  const t = useTranslations('settings.products.dialog');
  return (
    <div className="grid gap-5 sm:grid-cols-3">
      <Field label={t('minWattageWp')} hint={t('wattageRangeHint')} error={errors.minWattageWp}>
        <NumberInput
          unit="whole"
          value={draft.minWattageWp ?? null}
          onValueChange={(value) => set('minWattageWp', value)}
        />
      </Field>
      <Field label={t('maxWattageWp')} error={errors.maxWattageWp}>
        <NumberInput
          unit="whole"
          value={draft.maxWattageWp ?? null}
          onValueChange={(value) => set('maxWattageWp', value)}
        />
      </Field>
      <Field
        label={t('performanceYears')}
        hint={t('performanceYearsHint')}
        error={errors.performanceWarrantyYears}
      >
        <NumberInput
          unit="whole"
          value={draft.performanceWarrantyYears ?? null}
          onValueChange={(value) => set('performanceWarrantyYears', value)}
        />
      </Field>
    </div>
  );
}

/** Inverters: output phase (checked against the site), MPPT channels and voltage. */
export function InverterFields({ draft, set, errors }: FieldsProps) {
  const t = useTranslations('settings.products.dialog');
  return (
    <div className="grid gap-5 sm:grid-cols-3">
      <Field label={t('phase')} error={errors.phase}>
        <Select
          value={draft.phase ?? undefined}
          onValueChange={(value) => set('phase', value)}
          placeholder={t('phasePick')}
          label={t('phase')}
          options={ELECTRIC_PHASES.map((value) => ({ value, label: t(`phases.${value}`) }))}
        />
      </Field>
      <Field label={t('mpptCount')} error={errors.mpptCount}>
        <NumberInput
          unit="whole"
          value={draft.mpptCount ?? null}
          onValueChange={(value) => set('mpptCount', value)}
        />
      </Field>
      <Field label={t('voltage')} hint={t('voltageHint')} error={errors.voltage}>
        <Input
          value={draft.voltage ?? ''}
          maxLength={PRODUCT_FIELD_LIMITS.voltage}
          onChange={(event) => set('voltage', event.target.value || null)}
        />
      </Field>
    </div>
  );
}
