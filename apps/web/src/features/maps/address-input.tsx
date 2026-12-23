'use client';

import type { AddressPlace, AddressSuggestion } from '@oneohm/api-contracts';
import { cn, Input } from '@oneohm/design-system/web';
import { LoaderCircle, MapPin, Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Popover as PopoverPrimitive } from 'radix-ui';
import { type KeyboardEvent, useId, useRef, useState } from 'react';
import { useAddressSearch } from './use-address-search';

interface AddressInputProps {
  readonly name: string;
  readonly value: string;
  readonly onChange: (text: string) => void;
  /** The pick, and its parts; null when Google could not give them. */
  readonly onPick: (picked: AddressSuggestion, place: AddressPlace | null) => void;
}

/**
 * An address box that lists matching places from Google while someone types. Arrows move,
 * Enter picks, Escape closes; typing the whole address by hand works as before.
 */
export function AddressInput({ name, value, onChange, onPick }: AddressInputProps) {
  const t = useTranslations('maps.search');
  const listId = useId();
  const box = useRef<HTMLDivElement>(null);
  // Only typing or the Down key opens the list: a saved address must not search by itself.
  const [typing, setTyping] = useState(false);
  const [active, setActive] = useState(-1);
  const { suggestions, searching, available, pick } = useAddressSearch(typing ? value : '');
  const open = typing && suggestions.length > 0;
  const close = () => {
    setTyping(false);
    setActive(-1);
  };

  const choose = async (picked: AddressSuggestion | undefined) => {
    if (!picked) return;
    close();
    onPick(picked, await pick(picked));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!open) {
      // Down opens the list again after Escape, and searches for a saved address on request.
      if (event.key === 'ArrowDown') setTyping(true);
      return;
    }
    const last = suggestions.length - 1;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((current) => (current >= last ? 0 : current + 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((current) => (current <= 0 ? last : current - 1));
    } else if (event.key === 'Enter' && active >= 0) {
      event.preventDefault();
      void choose(suggestions[active]);
    }
  };

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={(next) => !next && close()}>
      <PopoverPrimitive.Anchor asChild>
        <div ref={box}>
          <Input
            name={name}
            role="combobox"
            aria-expanded={open}
            aria-controls={open ? listId : undefined}
            aria-autocomplete="list"
            aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
            // The browser's own address list would cover this one.
            autoComplete="off"
            placeholder={t('placeholder')}
            leading={<Search />}
            trailing={
              searching && (
                <LoaderCircle aria-label={t('searching')} className="size-4 animate-spin" />
              )
            }
            value={value}
            onChange={(event) => {
              onChange(event.target.value);
              setTyping(true);
              setActive(-1);
            }}
            onKeyDown={onKeyDown}
            onBlur={close}
          />
          {!available && (
            <p role="status" className="mt-1.5 type-body-sm text-ink-muted">
              {t('off')}
            </p>
          )}
        </div>
      </PopoverPrimitive.Anchor>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align="start"
          sideOffset={6}
          collisionPadding={12}
          // The person keeps typing: the list never takes the cursor.
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
          onInteractOutside={(event) => {
            if (box.current?.contains(event.target as Node)) event.preventDefault();
          }}
          className={cn(
            'oh-pop z-50 flex flex-col overflow-hidden rounded-lg border border-hairline bg-raised shadow-e3',
            'w-(--radix-popover-trigger-width) min-w-72 max-w-[calc(100vw-1.5rem)]',
          )}
        >
          <div id={listId} role="listbox" aria-label={t('list')} className="p-1">
            {suggestions.map((item, index) => (
              <div
                key={item.placeId}
                id={`${listId}-${index}`}
                role="option"
                tabIndex={-1}
                aria-selected={index === active}
                onMouseMove={() => setActive(index)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => void choose(item)}
                onKeyDown={() => undefined}
                className={cn(
                  'flex min-h-11 cursor-default select-none items-center gap-2.5 rounded-sm px-2.5 py-2',
                  index === active && 'bg-sunken',
                )}
              >
                <MapPin aria-hidden className="size-4 shrink-0 text-ink-faint" />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate type-body text-ink">{item.main}</span>
                  <span className="truncate type-body-sm text-ink-faint">{item.secondary}</span>
                </span>
              </div>
            ))}
          </div>
          {/* Google asks for its name wherever its places are listed. */}
          <p className="border-hairline border-t px-3 py-1.5 text-right type-body-sm text-ink-faint">
            Google Maps
          </p>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
