'use client';

import type { CustomerGroupRef } from '@oneohm/api-contracts';
import { cn, controlSurface, useField, useToast } from '@oneohm/design-system/web';
import { Check, ChevronDown, Plus, Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Popover as PopoverPrimitive } from 'radix-ui';
import { type KeyboardEvent, useId, useState } from 'react';
import { describeError } from '@/lib/api/api-error';
import { type PickerRow, pickerRows } from './group-picker-rows';
import { useCreateCustomerGroup, useCustomerGroups } from './use-customer-groups';

/**
 * Pick the customer's group, or type a new name and "Create group …" adds it on the spot.
 * Archived groups are not offered, but a customer already in one keeps it.
 */
export function GroupPicker({
  value,
  onChange,
  disabled,
  className,
}: {
  readonly value: CustomerGroupRef | null;
  readonly onChange: (group: CustomerGroupRef | null) => void;
  readonly disabled?: boolean;
  readonly className?: string;
}) {
  const t = useTranslations('customerGroups.picker');
  const toast = useToast();
  const field = useField();
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [active, setActive] = useState(0);
  const groups = useCustomerGroups(open || value !== null);
  const create = useCreateCustomerGroup();
  const rows = pickerRows(groups.data ?? [], typed, value?.id ?? null);

  const choose = (row: PickerRow | undefined) => {
    if (!row || create.isPending) return;
    if (row.kind === 'create') {
      create.mutate(
        { name: row.name, reuse: true },
        {
          onSuccess: (group) => {
            onChange({ id: group.id, name: group.name, active: group.active });
            setOpen(false);
          },
          onError: (error) =>
            toast({ tone: 'error', title: t('createFailed'), description: describeError(error) }),
        },
      );
      return;
    }
    onChange(row.kind === 'group' ? row.group : null);
    setOpen(false);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const last = rows.length - 1;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive((current) => (current + step + rows.length) % Math.max(rows.length, 1));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      choose(rows[Math.min(active, last)]);
    }
  };

  const label = (row: PickerRow) =>
    row.kind === 'none'
      ? t('none')
      : row.kind === 'create'
        ? t('create', { name: row.name })
        : row.group.active
          ? row.group.name
          : t('archived', { name: row.group.name });

  return (
    <PopoverPrimitive.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setTyped('');
        setActive(0);
      }}
    >
      <PopoverPrimitive.Trigger
        type="button"
        id={field?.id}
        aria-describedby={field?.describedBy}
        aria-invalid={field?.invalid || undefined}
        aria-haspopup="listbox"
        disabled={disabled}
        className={cn(
          controlSurface,
          'flex h-11 items-center justify-between gap-2 px-3 text-left type-body',
          className,
        )}
      >
        <span className={cn('min-w-0 truncate', !value && 'text-ink-faint')}>
          {value
            ? value.active
              ? value.name
              : t('archived', { name: value.name })
            : t('placeholder')}
        </span>
        <ChevronDown aria-hidden className="size-4 shrink-0 text-ink-faint" />
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align="start"
          sideOffset={6}
          collisionPadding={12}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            (event.currentTarget as HTMLElement).querySelector('input')?.focus();
          }}
          className={cn(
            'oh-pop z-50 flex flex-col overflow-hidden rounded-lg border border-hairline bg-raised shadow-e3',
            'w-(--radix-popover-trigger-width) min-w-72 max-w-[calc(100vw-1.5rem)]',
            'max-h-[min(24rem,var(--radix-popover-content-available-height))]',
          )}
        >
          <div className="relative border-hairline border-b p-2">
            <Search
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-4.5 size-4 -translate-y-1/2 text-ink-faint"
            />
            <input
              type="search"
              role="combobox"
              aria-expanded
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={rows[active] ? `${listId}-${active}` : undefined}
              aria-label={t('search')}
              placeholder={t('search')}
              value={typed}
              maxLength={80}
              onChange={(event) => {
                setTyped(event.target.value);
                setActive(0);
              }}
              onKeyDown={onKeyDown}
              className="h-9 w-full rounded-md bg-sunken pr-2 pl-9 type-body text-ink outline-none placeholder:text-ink-faint"
            />
          </div>
          <div
            id={listId}
            role="listbox"
            aria-label={t('search')}
            aria-busy={create.isPending || undefined}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1"
          >
            {rows.every((row) => row.kind === 'none') && (
              <p className="px-2.5 py-3 type-body-sm text-ink-muted">
                {typed ? t('noMatch') : t('empty')}
              </p>
            )}
            {rows.map((row, index) => {
              const selected =
                (row.kind === 'none' && !value) ||
                (row.kind === 'group' && row.group.id === value?.id);
              return (
                <div
                  key={row.kind === 'group' ? row.group.id : row.kind}
                  id={`${listId}-${index}`}
                  role="option"
                  tabIndex={-1}
                  aria-selected={selected}
                  onMouseMove={() => setActive(index)}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => choose(row)}
                  onKeyDown={() => undefined}
                  className={cn(
                    'relative flex min-h-10 cursor-default select-none items-center gap-2 rounded-sm py-2 pr-8 pl-2.5 type-body',
                    row.kind === 'create' ? 'text-accent' : 'text-ink',
                    row.kind === 'none' && 'text-ink-muted',
                    index === active && 'bg-sunken',
                  )}
                >
                  {row.kind === 'create' && <Plus aria-hidden className="size-4 shrink-0" />}
                  <span className="truncate">{label(row)}</span>
                  {selected && (
                    <Check aria-hidden className="absolute right-2.5 size-4 text-accent" />
                  )}
                </div>
              );
            })}
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
