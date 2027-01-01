'use client';

import { Check, ChevronDown } from 'lucide-react';
import { Select as SelectPrimitive } from 'radix-ui';
import type { ReactNode } from 'react';
import { cn } from '../lib/cn';
import { controlSurface, useField } from './field';

export interface SelectOption<TValue extends string> {
  readonly value: TValue;
  readonly label: string;
  readonly description?: string;
  readonly icon?: ReactNode;
}

interface SelectProps<TValue extends string> {
  readonly open?: boolean;
  readonly onOpenChange?: (open: boolean) => void;
  readonly value: TValue | undefined;
  readonly onValueChange: (value: TValue) => void;
  readonly options: readonly SelectOption<TValue>[];
  /** Optional visual content after the label, outside the text used for typeahead. */
  readonly renderTrailing?: (
    option: SelectOption<TValue>,
    placement: 'trigger' | 'item',
  ) => ReactNode;
  readonly placeholder?: string;
  readonly disabled?: boolean;
  readonly className?: string;
  /** Accessible name when the select is not inside a Field. */
  readonly label?: string;
}

export function Select<TValue extends string>({
  open,
  onOpenChange,
  value,
  onValueChange,
  options,
  renderTrailing,
  placeholder = 'Choose…',
  disabled,
  className,
  label,
}: SelectProps<TValue>) {
  // A control with its own label stands apart from the surrounding Field.
  const surrounding = useField();
  const field = label ? null : surrounding;
  const handleChange = (next: string) => {
    const option = options.find((candidate) => candidate.value === next);
    if (option) onValueChange(option.value);
  };
  const selected = options.find((option) => option.value === value);
  const selectedLabel = selected?.label;
  return (
    <SelectPrimitive.Root
      {...(open === undefined ? {} : { open })}
      {...(onOpenChange ? { onOpenChange } : {})}
      {...(value === undefined ? {} : { value })}
      onValueChange={handleChange}
      {...(disabled === undefined ? {} : { disabled })}
    >
      <SelectPrimitive.Trigger
        id={field?.id}
        aria-label={label}
        aria-describedby={field?.describedBy}
        aria-invalid={field?.invalid || undefined}
        className={cn(
          controlSurface,
          'flex h-11 items-center justify-between gap-2 px-3 text-left type-body',
          'data-placeholder:text-ink-faint',
          className,
        )}
      >
        {/*
          The label is rendered directly so it shows before hydration too. It stays on one
          line in any width: a long one ends in "…" and shows in full on hover.
        */}
        <span className="min-w-0 flex-1 truncate" title={selectedLabel}>
          <SelectPrimitive.Value placeholder={placeholder}>{selectedLabel}</SelectPrimitive.Value>
        </span>
        {selected && renderTrailing?.(selected, 'trigger')}
        <SelectPrimitive.Icon className="shrink-0">
          <ChevronDown aria-hidden className="size-4 text-ink-faint" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={6}
          className={cn(
            'z-50 max-h-(--radix-select-content-available-height) min-w-(--radix-select-trigger-width)',
            'oh-pop overflow-hidden rounded-lg border border-hairline bg-raised p-1 shadow-e3',
            renderTrailing && 'w-(--radix-select-trigger-width)',
          )}
        >
          <SelectPrimitive.Viewport>
            {options.map((option) => (
              <SelectPrimitive.Item
                key={option.value}
                value={option.value}
                {...(renderTrailing ? { textValue: option.label } : {})}
                className={cn(
                  'relative flex min-h-10 cursor-default select-none items-center gap-2.5 rounded-sm py-2 pr-8 pl-2.5',
                  'type-body text-ink outline-none data-highlighted:bg-sunken data-disabled:opacity-50',
                  renderTrailing &&
                    'min-h-16 rounded-lg px-3 data-[state=checked]:bg-accent/10 data-[state=checked]:text-accent',
                )}
              >
                {option.icon && (
                  <span className="text-ink-muted [&_svg]:size-4">{option.icon}</span>
                )}
                <span className={cn('flex flex-col', renderTrailing && 'min-w-0 break-words')}>
                  <SelectPrimitive.ItemText>{option.label}</SelectPrimitive.ItemText>
                  {option.description && (
                    <span className="type-body-sm text-ink-faint">{option.description}</span>
                  )}
                </span>
                <SelectPrimitive.ItemIndicator
                  className={cn('text-accent', renderTrailing ? 'shrink-0' : 'absolute right-2.5')}
                >
                  <Check aria-hidden className="size-4" />
                </SelectPrimitive.ItemIndicator>
                {renderTrailing?.(option, 'item')}
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}
