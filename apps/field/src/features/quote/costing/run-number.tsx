import { RUN_NUMBER_LIMITS, type RunNumberField, readRunNumber } from '@oneohm/domain';
import { Field, Input } from '@oneohm/mobile-ui';
import { useEffect, useState } from 'react';
import { QUOTE_COSTING } from '@/copy/quote-costing';

const show = (value: number | null | undefined) =>
  value === null || value === undefined ? '' : String(Math.round(value * 100) / 100);

function problemText(field: RunNumberField, text: string): string | undefined {
  const { problem } = readRunNumber(field, text);
  const copy = QUOTE_COSTING.runs;
  const limits = RUN_NUMBER_LIMITS[field];
  if (problem === null) return undefined;
  if (problem === 'not_a_number') return copy.notANumber[field];
  if (problem === 'not_whole') return copy.not_whole;
  return problem === 'too_small'
    ? copy.too_small(String(limits.min))
    : copy.too_big(limits.max.toLocaleString('en-IN'));
}

/**
 * One number of a cable run, typed freely. Text that cannot be right gets a plain message
 * under it; the price keeps the last number that was right.
 */
export function RunNumber({
  field,
  value,
  onChange,
}: {
  readonly field: RunNumberField;
  readonly value: number | null | undefined;
  readonly onChange: (value: number) => void;
}) {
  const label = QUOTE_COSTING.runs[field];
  const [text, setText] = useState(() => show(value));
  useEffect(() => {
    setText((current) =>
      readRunNumber(field, current).value === (value ?? 0) ? current : show(value),
    );
  }, [field, value]);
  const error = problemText(field, text);
  return (
    <Field label={label} error={error}>
      <Input
        value={text}
        keyboardType="decimal-pad"
        mono
        invalid={error !== undefined}
        accessibilityLabel={label}
        onChangeText={(next) => {
          setText(next);
          const reading = readRunNumber(field, next);
          if (reading.value !== null) onChange(reading.value);
        }}
      />
    </Field>
  );
}
