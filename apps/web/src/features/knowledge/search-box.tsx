'use client';

import { Input } from '@oneohm/design-system/web';
import { Search, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';

const typing = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

/** The search of a Knowledge Centre page. The "/" key puts the cursor in it. */
export function SearchBox({
  value,
  onChange,
  label,
  placeholder = label,
  large = false,
  shortcut = true,
}: {
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly label: string;
  readonly placeholder?: string;
  readonly large?: boolean;
  /** Off inside a sheet, where the key does nothing. */
  readonly shortcut?: boolean;
}) {
  const t = useTranslations('knowledge.home');
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!shortcut) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.isComposing || typing(event.target)) return;
      // A sheet or dialog above the page keeps its own keys.
      if (document.querySelector('[role="dialog"]')) return;
      event.preventDefault();
      box.current?.focus();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [shortcut]);
  return (
    <Input
      ref={box}
      type="search"
      aria-label={label}
      placeholder={placeholder}
      value={value}
      maxLength={100}
      onChange={(event) => onChange(event.target.value)}
      leading={<Search aria-hidden />}
      className={`[&::-webkit-search-cancel-button]:hidden ${large ? 'h-14 rounded-lg text-[1.0625rem]' : ''}`}
      trailing={
        value ? (
          <button
            type="button"
            aria-label={t('clear')}
            onClick={() => {
              onChange('');
              box.current?.focus();
            }}
            className="inline-flex size-9 items-center justify-center rounded-full hover:bg-sunken hover:text-ink"
          >
            <X aria-hidden className="size-4" />
          </button>
        ) : shortcut ? (
          <kbd
            aria-hidden
            className="mr-1 rounded-sm border border-hairline bg-surface px-1.5 font-mono text-[0.75rem] max-md:hidden"
          >
            /
          </kbd>
        ) : undefined
      }
    />
  );
}
