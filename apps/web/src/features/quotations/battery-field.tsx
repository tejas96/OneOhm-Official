'use client';

import type { Product } from '@oneohm/api-contracts';
import { Field, SearchSelect } from '@oneohm/design-system/web';
import { MAX_BATTERIES } from '@oneohm/domain';
import { useTranslations } from 'next-intl';
import { CountStepper } from '@/components/count-stepper';
import { batteryLine, productOptions, useSearchWords, withHint } from '@/components/product-search';

const NO_BATTERY = 'none';

export interface BatteryPick {
  readonly batteryProductId: string | null;
  readonly batteryQuantity: number;
}

/** The battery model and how many of it; the total storage shows once one is picked. */
export function BatteryField({
  value,
  onChange,
  batteries,
  hint,
  error,
}: {
  readonly value: BatteryPick;
  readonly onChange: (pick: BatteryPick) => void;
  readonly batteries: readonly Product[];
  readonly hint?: string | undefined;
  readonly error?: string | undefined;
}) {
  const t = useTranslations('quotations.battery');
  const words = useSearchWords();
  const { batteryProductId, batteryQuantity } = value;
  const product = batteries.find((entry) => entry.id === batteryProductId);
  const total = product
    ? batteryLine({
        ratedW: product.ratedW ? product.ratedW * batteryQuantity : null,
        capacityWh: product.capacityWh ? product.capacityWh * batteryQuantity : null,
      })
    : undefined;
  return (
    <Field label={t('label')} hint={total ? t('total', { total }) : hint} error={error}>
      <div className="flex items-center gap-2">
        <SearchSelect
          {...words}
          label={t('label')}
          value={batteryProductId ?? NO_BATTERY}
          onValueChange={(next) =>
            onChange(
              next === NO_BATTERY
                ? { batteryProductId: null, batteryQuantity: 1 }
                : { batteryProductId: next, batteryQuantity },
            )
          }
          options={[
            { value: NO_BATTERY, label: t('none') },
            ...productOptions(batteries, (entry) => withHint(entry, batteryLine(entry))),
          ]}
          className="min-w-0 flex-1"
        />
        {batteryProductId && (
          <CountStepper
            label={t('count')}
            value={batteryQuantity}
            max={MAX_BATTERIES}
            onChange={(next) => onChange({ batteryProductId, batteryQuantity: next })}
          />
        )}
      </div>
    </Field>
  );
}
