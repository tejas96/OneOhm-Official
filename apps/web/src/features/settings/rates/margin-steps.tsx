'use client';

import type { RateCardValues } from '@oneohm/api-contracts';
import { Field } from '@oneohm/design-system/web';
import { MAX_MARGIN_STEPS } from '@oneohm/domain';
import { useTranslations } from 'next-intl';
import { NumberInput } from '../number-input';
import { SizeSteps } from './size-steps';

type Step = NonNullable<RateCardValues['pricing']['steps']>[number];

/** A margin on the price, as the profit on cost that people compare it with. */
const onCost = (marginBp: number) => (marginBp / (10_000 - marginBp)) * 100;

/** Other target margins from a system size up; sizes below the first row keep the main one. */
export function MarginSteps({
  steps,
  onChange,
  errors,
}: {
  readonly steps: readonly Step[];
  readonly onChange: (steps: Step[]) => void;
  readonly errors: Readonly<Record<string, string>>;
}) {
  const t = useTranslations('costing.rules.steps');
  return (
    <SizeSteps
      title={t('title')}
      hint={t('hint')}
      steps={steps}
      onChange={onChange}
      max={MAX_MARGIN_STEPS}
      blank={(fromWp, last) => ({ fromWp, marginBp: last?.marginBp ?? 1_500 })}
      sizeError={(index) => errors[`pricing.steps.${index}.fromWp`]}
    >
      {(step, index, update) => (
        <Field
          label={t('margin')}
          hint={
            step.marginBp < 9_000
              ? t('onCost', { percent: onCost(step.marginBp).toFixed(1) })
              : undefined
          }
          error={errors[`pricing.steps.${index}.marginBp`]}
        >
          <NumberInput
            unit="basisPoints"
            value={step.marginBp}
            onValueChange={(marginBp) => update({ marginBp: marginBp ?? 0 })}
          />
        </Field>
      )}
    </SizeSteps>
  );
}
