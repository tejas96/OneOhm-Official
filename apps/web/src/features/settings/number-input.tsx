'use client';

import { Input } from '@oneohm/design-system/web';
import { type ComponentPropsWithRef, useEffect, useRef, useState } from 'react';
import {
  isShorthand,
  type NumberUnit,
  readNumberText,
  textAfterChange,
  textOnFocus,
  toText,
} from './number-text';

interface NumberInputProps
  extends Omit<ComponentPropsWithRef<'input'>, 'value' | 'onChange' | 'type'> {
  readonly value: number | null;
  readonly onValueChange: (value: number | null) => void;
  /** paise (shown as ₹), basisPoints (shown as %), watts (shown as kW), whole or decimal numbers. */
  readonly unit: NumberUnit;
}

/**
 * A number field that keeps integers in the model (paise, basis points) while people
 * type rupees and percentages. Partial input like "12." stays as typed; the value is
 * never negative, never NaN and never a fraction of a paise. A 0 goes away while a person
 * is in the box and comes back when they leave it empty.
 */
export function NumberInput({
  value,
  onValueChange,
  unit,
  onFocus,
  onBlur,
  ...props
}: NumberInputProps) {
  const [text, setText] = useState(() => toText(value, unit));
  const editing = useRef(false);

  useEffect(() => {
    setText((current) => textAfterChange({ text: current, value, unit, editing: editing.current }));
  }, [value, unit]);

  return (
    <Input
      {...props}
      type="text"
      inputMode="decimal"
      value={text}
      leading={unit === 'paise' ? <span className="text-[0.875rem]">₹</span> : undefined}
      trailing={
        unit === 'basisPoints' ? <span className="pr-1 text-[0.875rem]">%</span> : undefined
      }
      className="text-right font-mono tabular-nums"
      onFocus={(event) => {
        editing.current = true;
        setText((current) => textOnFocus(current, value));
        onFocus?.(event);
      }}
      onBlur={(event) => {
        editing.current = false;
        setText(toText(value, unit));
        onBlur?.(event);
      }}
      onChange={(event) => {
        // "1.2 lakh" is not ₹1.20: it does not enter at all.
        if (isShorthand(event.target.value)) return;
        // Letters, minus signs and extra decimals never get in; pasted "₹1,00,000.50" works.
        const next = readNumberText(event.target.value, unit);
        setText(next.text);
        onValueChange(next.value);
      }}
    />
  );
}
