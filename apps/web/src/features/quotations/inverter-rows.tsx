'use client';

import type { Product } from '@oneohm/api-contracts';
import {
  Button,
  Field,
  IconButton,
  SearchSelect,
  SegmentedControl,
} from '@oneohm/design-system/web';
import { type ElectricPhase, MAX_INVERTERS_PER_MODEL } from '@oneohm/domain';
import { Plus, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';
import { CountStepper } from '@/components/count-stepper';
import { catalogName, productOptions, useSearchWords, withHint } from '@/components/product-search';
import {
  EMPTY_INVERTER_ROW,
  type InverterRow,
  MAX_INVERTER_MODELS,
  rowsTotalW,
} from './inverter-rows-state';
import { SystemWarningList } from './system-warning-list';
import { inverterWarnings } from './system-warnings';

const kw = (watts: number) => `${Number((watts / 1000).toFixed(2)).toLocaleString('en-IN')} kW`;

/**
 * The inverters of a quotation: one row per model with how many, more rows for a mix
 * ("50 kW + 30 kW"). Shows the total AC rating against the panels and warns when they
 * do not fit, or when a model's phase differs from the site's; warnings never block.
 */
export function InverterRowsField({
  rows,
  onChange,
  inverters,
  capacityWp,
  error,
  hint,
  needsBattery = false,
  sitePhase = null,
  auto,
}: {
  readonly rows: readonly InverterRow[];
  readonly onChange: (rows: InverterRow[]) => void;
  readonly inverters: readonly Product[];
  /** The panels' DC size, to check the inverters against; 0 when not known yet. */
  readonly capacityWp: number;
  readonly error?: string | undefined;
  readonly hint?: string | undefined;
  /** A hybrid or off-grid system, or one with a battery: an on-grid inverter cannot run it. */
  readonly needsBattery?: boolean;
  /** The site's supply phase, when recorded; a model with another phase is flagged. */
  readonly sitePhase?: ElectricPhase | null;
  /** The Auto / Manual switch; left out where inverters are only picked by hand. */
  readonly auto?: { readonly on: boolean; readonly onChange: (on: boolean) => void } | undefined;
}) {
  const t = useTranslations('quotations.inverters');
  const words = useSearchWords();
  const options = useMemo(
    () =>
      productOptions(inverters, (product) =>
        withHint(
          product,
          [
            product.ratedW ? kw(product.ratedW) : null,
            product.phase ? t(`phaseShort.${product.phase}`) : null,
          ]
            .filter(Boolean)
            .join(' · ') || undefined,
        ),
      ),
    [inverters, t],
  );
  const shown = rows.length > 0 ? rows : [EMPTY_INVERTER_ROW];
  const update = (index: number, next: Partial<InverterRow>) =>
    onChange(shown.map((row, at) => (at === index ? { ...row, ...next } : row)));
  const totalW = rowsTotalW(shown, inverters);
  const warnings = inverterWarnings(shown, inverters, { capacityWp, needsBattery, sitePhase });
  return (
    <Field label={t('label')} hint={error ? undefined : hint} error={error} required>
      <div className="flex flex-col gap-2">
        {auto && (
          <SegmentedControl
            size="sm"
            label={t('mode')}
            value={auto.on ? 'auto' : 'manual'}
            onValueChange={(value) => auto.onChange(value === 'auto')}
            options={[
              { value: 'auto', label: t('auto') },
              { value: 'manual', label: t('manual') },
            ]}
            className="self-start"
          />
        )}
        <ul className="flex flex-col gap-2">
          {shown.map((row, index) => {
            const product = inverters.find((entry) => entry.id === row.productId);
            const rowName = product ? catalogName(product) : t('row', { index: index + 1 });
            return (
              // Rows have no id of their own; their place is their identity.
              <li key={index} className="flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <SearchSelect
                    {...words}
                    label={t('model', { index: index + 1 })}
                    value={row.productId ?? undefined}
                    onValueChange={(productId) => update(index, { productId })}
                    options={options}
                    className="min-w-0 flex-1"
                  />
                  <span aria-hidden className="type-body-sm text-ink-faint">
                    ×
                  </span>
                  <CountStepper
                    label={t('count', { name: rowName })}
                    value={Number(row.quantity) || 1}
                    max={MAX_INVERTERS_PER_MODEL}
                    onChange={(quantity) => update(index, { quantity: String(quantity) })}
                  />
                  {shown.length > 1 && (
                    <IconButton
                      label={t('remove', { name: rowName })}
                      size="sm"
                      variant="quiet"
                      onClick={() => onChange(shown.filter((_, at) => at !== index))}
                    >
                      <X />
                    </IconButton>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button
            variant="quiet"
            size="sm"
            disabled={shown.length >= MAX_INVERTER_MODELS}
            onClick={() => onChange([...shown, EMPTY_INVERTER_ROW])}
          >
            <Plus aria-hidden />
            {t('add')}
          </Button>
          {totalW > 0 && (
            <span className="type-body-sm text-ink-muted tabular-nums">
              {capacityWp > 0
                ? t('totalAgainst', { ac: kw(totalW), dc: kw(capacityWp) })
                : t('total', { ac: kw(totalW) })}
            </span>
          )}
        </div>
        <SystemWarningList warnings={warnings} />
      </div>
    </Field>
  );
}
