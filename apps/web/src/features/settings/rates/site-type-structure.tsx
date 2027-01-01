'use client';

import type { RateCardValues } from '@oneohm/api-contracts';
import { Field, Input } from '@oneohm/design-system/web';
import { isBuiltInStructureType, type StructureType } from '@oneohm/domain';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { NumberInput } from '../number-input';
import { DecimalInput } from './decimal-input';
import { PartsEditor } from './site-editors';
import { StructurePhotoEditor } from './structure-photo-editor';

export type Site = RateCardValues['sites'][StructureType] & {};

export function Part({
  title,
  hint,
  children,
}: {
  readonly title: string;
  readonly hint: string;
  readonly children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 border-t border-hairline pt-6 first:border-t-0 first:pt-0">
      <div className="flex flex-col gap-1">
        <h3 className="type-title-md text-ink">{title}</h3>
        <p className="type-body-sm text-ink-faint">{hint}</p>
      </div>
      {children}
    </section>
  );
}

/** The mounting structure of a site type: its name, its parts, or a price per kW without them. */
export function SiteTypeStructure({
  type,
  site,
  rates,
  fromCost,
  set,
}: {
  readonly type: StructureType | null;
  readonly site: Site;
  readonly rates: RateCardValues['rateLines'];
  /** Prices follow from cost, so a selling price here is not used. */
  readonly fromCost: boolean;
  readonly set: <K extends keyof Site>(key: K, value: Site[K]) => void;
}) {
  const t = useTranslations('costing.sites.sheet');
  const typeT = useTranslations('costing.sites.types');
  const partsOnly = site.parts.length === 0 ? t('partsUnused') : undefined;
  return (
    <Part title={t('structure')} hint={t('structureHint')}>
      <Field label={t('name')} hint={t('nameHint')} required={!isBuiltInStructureType(type ?? '')}>
        <Input
          value={site.name ?? ''}
          maxLength={60}
          placeholder={type && isBuiltInStructureType(type) ? typeT(type) : undefined}
          onChange={(event) => set('name', event.target.value)}
        />
      </Field>
      {type && <StructurePhotoEditor key={type} structureKey={type} />}
      <Field label={t('label')} hint={t('labelHint')}>
        <Input value={site.label} onChange={(event) => set('label', event.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label={t('height')} hint={partsOnly}>
          <DecimalInput
            suffix="m"
            value={site.heightM}
            onValueChange={(value) => set('heightM', value ?? 0)}
          />
        </Field>
        <Field label={t('panelsPerRow')} hint={partsOnly}>
          <DecimalInput
            value={site.panelsPerRow}
            onValueChange={(value) => set('panelsPerRow', Math.max(1, Math.round(value ?? 1)))}
          />
        </Field>
      </div>
      <PartsEditor parts={site.parts} rates={rates} onChange={(parts) => set('parts', parts)} />
      {site.parts.length === 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label={t('benchmarkPrice')}
            hint={fromCost ? t('priceUnused') : t('benchmarkHint')}
          >
            <NumberInput
              unit="paise"
              value={site.perKw.pricePaise}
              onValueChange={(value) => set('perKw', { ...site.perKw, pricePaise: value ?? 0 })}
            />
          </Field>
          <Field label={t('benchmarkCost')} hint={fromCost ? t('benchmarkHint') : undefined}>
            <NumberInput
              unit="paise"
              value={site.perKw.costPaise}
              onValueChange={(value) => set('perKw', { ...site.perKw, costPaise: value ?? 0 })}
            />
          </Field>
        </div>
      )}
    </Part>
  );
}
