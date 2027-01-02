'use client';

import { cn, IconButton } from '@oneohm/design-system/web';
import { Minus, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

/**
 * A count with − and + that can also be typed. Only whole numbers from `min` to `max` are
 * passed on; a box left empty or out of range goes back to the last good count.
 */
export function CountStepper({
  value,
  onChange,
  label,
  min = 1,
  max,
  disabled = false,
}: {
  /** Null while there is nothing to count yet. */
  readonly value: number | null;
  readonly onChange: (value: number) => void;
  /** What is counted, for people who cannot see the row: "Panels". */
  readonly label: string;
  readonly min?: number;
  readonly max: number;
  readonly disabled?: boolean;
}) {
  const t = useTranslations('countStepper');
  // Half-typed text, shown only while the count is still the one it was typed for: a count
  // changed from elsewhere (another size, another panel) always shows.
  const [typed, setTyped] = useState<{ text: string; count: number | null } | null>(null);
  const allowed = (next: number) => Number.isInteger(next) && next >= min && next <= max;
  // Refused text stays red while it is there; leaving the box brings the count back.
  const refused =
    typed !== null && typed.count === value && typed.text !== '' && !allowed(Number(typed.text));
  const step = (by: number) => {
    setTyped(null);
    // From an empty box, + starts at the fewest.
    onChange(value === null ? min : Math.min(max, Math.max(min, value + by)));
  };
  return (
    <div
      className={cn(
        'flex h-11 shrink-0 items-center rounded-md border border-hairline bg-raised px-1',
        disabled && 'opacity-60',
        refused && 'border-blocked',
      )}
    >
      <IconButton
        label={t('less', { item: label })}
        size="sm"
        variant="quiet"
        disabled={disabled || value === null || value <= min}
        onClick={() => step(-1)}
      >
        <Minus />
      </IconButton>
      <input
        aria-label={label}
        aria-invalid={refused || undefined}
        title={t('range', { min, max })}
        inputMode="numeric"
        disabled={disabled}
        value={typed?.count === value ? typed.text : String(value ?? '')}
        placeholder="–"
        onFocus={(event) => event.target.select()}
        onChange={(event) => {
          const text = event.target.value.replace(/\D/g, '').slice(0, String(max).length);
          const good = text !== '' && allowed(Number(text));
          setTyped({ text, count: good ? Number(text) : value });
          if (good) onChange(Number(text));
        }}
        onBlur={() => setTyped(null)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') setTyped(null);
          if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
          event.preventDefault();
          step(event.key === 'ArrowUp' ? 1 : -1);
        }}
        className={cn(
          'w-11 bg-transparent text-center font-mono type-body tabular-nums outline-none',
          refused ? 'text-blocked' : 'text-ink',
        )}
      />
      <IconButton
        label={t('more', { item: label })}
        size="sm"
        variant="quiet"
        disabled={disabled || (value !== null && value >= max)}
        onClick={() => step(1)}
      >
        <Plus />
      </IconButton>
    </div>
  );
}
