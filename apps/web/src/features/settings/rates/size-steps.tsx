'use client';

import { Button, Field, IconButton } from '@oneohm/design-system/web';
import { Plus, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { DecimalInput } from './decimal-input';

interface Sized {
  readonly fromWp: number;
}

/** Rows that apply from a system size up, each with its own value: a margin or a cost. */
export function SizeSteps<T extends Sized>({
  title,
  hint,
  steps,
  onChange,
  max,
  blank,
  sizeError,
  children,
}: {
  readonly title: string;
  readonly hint: string;
  readonly steps: readonly T[];
  readonly onChange: (steps: T[]) => void;
  readonly max: number;
  /** A new row after the last one, already 1 kW larger. */
  readonly blank: (fromWp: number, last: T | undefined) => T;
  readonly sizeError: (index: number) => string | undefined;
  /** The row's value field. */
  readonly children: (step: T, index: number, update: (next: Partial<T>) => void) => ReactNode;
}) {
  const t = useTranslations('costing.sizeSteps');
  const update = (index: number, next: Partial<T>) =>
    onChange(steps.map((step, at) => (at === index ? { ...step, ...next } : step)));
  const last = steps.at(-1);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <p className="type-body text-ink">{title}</p>
        <p className="type-body-sm text-ink-faint">{hint}</p>
      </div>
      <ul className="flex flex-col gap-3">
        {steps.map((step, index) => (
          // Rows have no id of their own; their place is their identity.
          <li key={index} className="flex items-start gap-3">
            <Field label={t('from')} error={sizeError(index)}>
              <DecimalInput
                suffix="kW"
                value={step.fromWp / 1000}
                onValueChange={(kw) =>
                  update(index, { fromWp: Math.round((kw ?? 0) * 1000) } as Partial<T>)
                }
              />
            </Field>
            {children(step, index, (next) => update(index, next))}
            <IconButton
              label={t('remove', { size: step.fromWp / 1000 })}
              size="sm"
              variant="quiet"
              className="mt-7"
              onClick={() => onChange(steps.filter((_, at) => at !== index))}
            >
              <X />
            </IconButton>
          </li>
        ))}
      </ul>
      <Button
        variant="quiet"
        size="sm"
        type="button"
        className="self-start"
        disabled={steps.length >= max}
        onClick={() => onChange([...steps, blank((last?.fromWp ?? 0) + 1000, last)])}
      >
        <Plus aria-hidden />
        {t('add')}
      </Button>
    </div>
  );
}
