import { Field, Input } from '@oneohm/mobile-ui';
import { useEffect, useRef, useState } from 'react';

const parse = (text: string): number | null | undefined => {
  const cleaned = text.replace(/\s/g, '');
  if (cleaned === '') return null;
  const value = Number(cleaned.replace(',', '.'));
  return Number.isFinite(value) && value >= 0 ? value : undefined;
};

const show = (value: number) => String(Math.round(value * 100) / 100);

/** A number that may have decimals (metres, quantities, days); half-typed "2." stays. */
export function NumberBox({
  label,
  value,
  onChange,
}: {
  readonly label: string;
  readonly value: number;
  /** Null when the box is emptied. */
  readonly onChange: (value: number | null) => void;
}) {
  const [text, setText] = useState(() => show(value));
  const editing = useRef(false);
  const shown = (current: string) =>
    parse(current) === value || (editing.current && parse(current) === null)
      ? current
      : show(value);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `shown` reads only the value
  useEffect(() => setText(shown), [value]);
  return (
    <Field label={label}>
      <Input
        value={text}
        keyboardType="decimal-pad"
        mono
        selectTextOnFocus
        accessibilityLabel={label}
        onFocus={() => {
          editing.current = true;
        }}
        onBlur={() => {
          editing.current = false;
          setText(shown);
        }}
        onChangeText={(next) => {
          setText(next);
          const parsed = parse(next);
          if (parsed !== undefined) onChange(parsed);
        }}
      />
    </Field>
  );
}
