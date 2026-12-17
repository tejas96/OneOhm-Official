'use client';

import { Field, Select } from '@oneohm/design-system/web';
import type { SpecField } from '@oneohm/domain';
import type { ReactNode } from 'react';
import { NumberInput } from '../number-input';
import type { NumberUnit } from '../number-text';
import type { ProductDraft } from './product-draft';

export type SetDraft = <K extends keyof ProductDraft>(key: K, value: ProductDraft[K]) => void;

/** What every group of boxes in the product form works on. */
export interface BoxesProps {
  readonly draft: ProductDraft;
  readonly set: SetDraft;
  readonly errors: Readonly<Record<string, string>>;
}

type NumberField = Exclude<SpecField, 'phase' | 'voltage' | 'technology'>;

/** One number of the draft; sizes are typed in kW and kWh and stored in watts. */
export function NumberBox({
  field,
  label,
  hint,
  unit = 'whole',
  required = false,
  draft,
  set,
  errors,
}: BoxesProps & {
  readonly field: NumberField;
  readonly label: string;
  readonly hint?: ReactNode;
  readonly unit?: NumberUnit;
  readonly required?: boolean;
}) {
  return (
    <Field label={label} hint={hint} error={errors[field]} required={required}>
      <NumberInput
        unit={unit}
        value={draft[field] ?? null}
        onValueChange={(value) => set(field, value)}
      />
    </Field>
  );
}

/**
 * A list where nothing is chosen yet. It shows `''` then, never `undefined`: Radix would
 * keep showing the last choice, and choosing it again would do nothing.
 */
export function ChoiceBox<TValue extends string>({
  label,
  hint,
  error,
  placeholder,
  value,
  onChoose,
  options,
}: {
  readonly label: string;
  readonly hint?: ReactNode;
  readonly error?: string | undefined;
  readonly placeholder: string;
  readonly value: TValue | null | undefined;
  readonly onChoose: (value: TValue) => void;
  readonly options: readonly { readonly value: TValue; readonly label: string }[];
}) {
  return (
    <Field label={label} hint={hint} error={error} required>
      <Select<TValue | ''>
        value={value ?? ''}
        onValueChange={(next) => next !== '' && onChoose(next)}
        placeholder={placeholder}
        options={options}
      />
    </Field>
  );
}
