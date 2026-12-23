'use client';

import type { RateCardValues } from '@oneohm/api-contracts';
import { Field } from '@oneohm/design-system/web';
import { MAX_COST_STEPS } from '@oneohm/domain';
import { useTranslations } from 'next-intl';
import { NumberInput } from '../number-input';
import { SizeSteps } from './size-steps';

type Step = NonNullable<RateCardValues['rateLines'][number]['steps']>[number];

/** Other costs of a rate from a system size up; smaller systems use the cost above. */
export function CostSteps({
  steps,
  onChange,
  error,
}: {
  readonly steps: readonly Step[];
  readonly onChange: (steps: Step[]) => void;
  readonly error: (field: string) => string | undefined;
}) {
  const t = useTranslations('costing.lines.steps');
  return (
    <SizeSteps
      title={t('title')}
      hint={t('hint')}
      steps={steps}
      onChange={onChange}
      max={MAX_COST_STEPS}
      blank={(fromWp, last) => ({ fromWp, costPaise: last?.costPaise ?? 0 })}
      sizeError={(index) => error(`steps.${index}.fromWp`)}
    >
      {(step, index, update) => (
        <Field label={t('cost')} error={error(`steps.${index}.costPaise`)}>
          <NumberInput
            unit="paise"
            value={step.costPaise}
            onValueChange={(costPaise) => update({ costPaise: costPaise ?? 0 })}
          />
        </Field>
      )}
    </SizeSteps>
  );
}
