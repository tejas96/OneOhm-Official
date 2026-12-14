'use client';

import type { FactFieldInfo } from '@oneohm/api-contracts';
import { Field, Input, Select, Textarea } from '@oneohm/design-system/web';
import { wattageOutsideRange } from '@oneohm/domain';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

/**
 * The inputs for the facts a task records. Labels, input kinds and hints come with the
 * task from the API (one list shared with the field app and the API's own errors).
 */
export function FactFields({
  fields,
  values,
  errors,
  onChange,
}: {
  readonly fields: readonly FactFieldInfo[];
  readonly values: Readonly<Record<string, string>>;
  readonly errors: Readonly<Record<string, string>>;
  readonly onChange: (key: string, value: string) => void;
}) {
  const t = useTranslations('projects.complete');
  /** A value outside the field's range (the quoted panel's wattage) warns; it never blocks. */
  const hintOf = (field: FactFieldInfo): ReactNode => {
    const { range } = field;
    const value = values[field.key] ?? '';
    if (range && wattageOutsideRange(value, { minWattageWp: range.min, maxWattageWp: range.max }))
      return <span className="text-at-risk">{t('outsideRange', { range: range.text })}</span>;
    return field.hint ?? null;
  };
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {fields.map((field) => (
        <Field
          key={field.key}
          label={field.label}
          required
          error={errors[field.key]}
          {...(field.input === 'long' ? { className: 'sm:col-span-2' } : {})}
          hint={hintOf(field)}
        >
          <FactInput
            field={field}
            value={values[field.key] ?? ''}
            onChange={(value) => onChange(field.key, value)}
          />
        </Field>
      ))}
    </div>
  );
}

/** One fact's box: a pick list for a choice (QA F14), a text area, or a line. */
function FactInput({
  field,
  value,
  onChange,
}: {
  readonly field: FactFieldInfo;
  readonly value: string;
  readonly onChange: (value: string) => void;
}) {
  if (field.input === 'choice' && field.options)
    return (
      <Select
        value={value || undefined}
        onValueChange={onChange}
        placeholder={field.label}
        options={field.options.map((option) => ({ value: option, label: option }))}
      />
    );
  const common = {
    name: field.key,
    value,
    onChange: (event: { target: { value: string } }) => onChange(event.target.value),
  };
  if (field.input === 'long') return <Textarea rows={3} {...common} />;
  return (
    <Input
      {...common}
      type={field.input === 'date' ? 'date' : 'text'}
      {...(field.input === 'number' ? { inputMode: 'decimal' as const } : {})}
    />
  );
}
