'use client';

import { Field, Input, SegmentedControl } from '@oneohm/design-system/web';
import { ELECTRIC_PHASES, INVERTER_TYPES, PRODUCT_FIELD_LIMITS } from '@oneohm/domain';
import { useTranslations } from 'next-intl';
import { EFFICIENCY_HINT } from './efficiency-hint';
import { type BoxesProps, ChoiceBox, NumberBox } from './product-boxes';

/**
 * The boxes that belong to the chosen category only (`CATEGORY_FIELDS`); cables, structure
 * and other goods have none.
 */
export function CategoryFields(props: BoxesProps) {
  const t = useTranslations('settings.products.dialog');
  const { category } = props.draft;
  const boxes =
    category === 'panel' ? (
      <PanelBoxes {...props} />
    ) : category === 'inverter' ? (
      <InverterBoxes {...props} />
    ) : category === 'battery' ? (
      <BatteryBoxes {...props} />
    ) : null;
  if (!boxes) return null;
  return (
    <fieldset className="flex flex-col gap-4 border-t border-hairline pt-5">
      <legend className="pb-1 type-label font-medium text-ink">{t('specs')}</legend>
      {boxes}
    </fieldset>
  );
}

function PanelBoxes(props: BoxesProps) {
  const t = useTranslations('settings.products.dialog');
  const { draft, set, errors } = props;
  return (
    <>
      <div className="grid gap-5 sm:grid-cols-2">
        <NumberBox {...props} field="wattageWp" label={t('wattageWp')} required />
        <Field label={t('dcrChoice')} hint={t('dcrHint')} error={errors.dcr} required>
          <SegmentedControl<'' | 'dcr' | 'nonDcr'>
            label={t('dcrChoice')}
            value={draft.dcr === null ? '' : draft.dcr ? 'dcr' : 'nonDcr'}
            onValueChange={(value) => set('dcr', value === 'dcr')}
            options={[
              { value: 'dcr', label: t('dcrOptions.dcr') },
              { value: 'nonDcr', label: t('dcrOptions.nonDcr') },
            ]}
            className="w-full [&>*]:flex-1"
          />
        </Field>
      </div>
      <div className="grid gap-5 sm:grid-cols-3">
        <NumberBox
          {...props}
          field="minWattageWp"
          label={t('minWattageWp')}
          hint={t('wattageRangeHint')}
        />
        <NumberBox {...props} field="maxWattageWp" label={t('maxWattageWp')} />
        <TechnologyBox {...props} label={t('technology')} hint={t('technologyHint')} />
        <NumberBox
          {...props}
          field="efficiencyBp"
          unit="basisPoints"
          label={t('efficiency')}
          hint={t(EFFICIENCY_HINT.panel)}
        />
        <NumberBox {...props} field="warrantyYears" label={t('warrantyYears')} />
        <NumberBox
          {...props}
          field="performanceWarrantyYears"
          label={t('performanceYears')}
          hint={t('performanceYearsHint')}
        />
      </div>
    </>
  );
}

function InverterBoxes(props: BoxesProps) {
  const t = useTranslations('settings.products.dialog');
  const { draft, set, errors } = props;
  return (
    <>
      <div className="grid gap-5 sm:grid-cols-3">
        <NumberBox
          {...props}
          field="ratedW"
          unit="watts"
          label={t('sizeKw')}
          hint={t('sizeHint')}
          required
        />
        {/* QA F47: the quotation builder matches the inverter to the system type by this. */}
        <ChoiceBox
          label={t('inverterType')}
          hint={t('inverterTypeHint')}
          error={errors.technology}
          placeholder={t('inverterTypePick')}
          value={INVERTER_TYPES.find((type) => type === draft.technology)}
          onChoose={(value) => set('technology', value)}
          options={INVERTER_TYPES.map((value) => ({ value, label: t(`inverterTypes.${value}`) }))}
        />
        <ChoiceBox
          label={t('phase')}
          error={errors.phase}
          placeholder={t('phasePick')}
          value={draft.phase}
          onChoose={(value) => set('phase', value)}
          options={ELECTRIC_PHASES.map((value) => ({ value, label: t(`phases.${value}`) }))}
        />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <NumberBox {...props} field="mpptCount" label={t('mpptCount')} />
        <Field label={t('voltage')} hint={t('voltageHint')} error={errors.voltage}>
          <Input
            value={draft.voltage ?? ''}
            maxLength={PRODUCT_FIELD_LIMITS.voltage}
            onChange={(event) => set('voltage', event.target.value || null)}
          />
        </Field>
        <NumberBox
          {...props}
          field="efficiencyBp"
          unit="basisPoints"
          label={t('efficiency')}
          hint={t(EFFICIENCY_HINT.inverter)}
        />
        <NumberBox {...props} field="warrantyYears" label={t('warrantyYears')} />
      </div>
    </>
  );
}

function BatteryBoxes(props: BoxesProps) {
  const t = useTranslations('settings.products.dialog');
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <NumberBox {...props} field="ratedW" unit="watts" label={t('powerKw')} required />
      <NumberBox {...props} field="capacityWh" unit="watts" label={t('storageKwh')} required />
      <TechnologyBox {...props} label={t('batteryType')} hint={t('batteryTypeHint')} />
      <NumberBox {...props} field="warrantyYears" label={t('warrantyYears')} />
    </div>
  );
}

function TechnologyBox({
  draft,
  set,
  errors,
  label,
  hint,
}: BoxesProps & { readonly label: string; readonly hint: string }) {
  return (
    <Field label={label} hint={hint} error={errors.technology}>
      <Input
        value={draft.technology ?? ''}
        maxLength={80}
        onChange={(event) => set('technology', event.target.value || null)}
      />
    </Field>
  );
}
