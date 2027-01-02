'use client';

import { cn, Tooltip } from '@oneohm/design-system/web';
import { CircleHelp } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { useCanReadGuides } from '../use-knowledge';
import { SHOW_KNOWLEDGE } from '../visibility';
import { HelpSheet } from './help-sheet';
import { screenOfPath } from './screen-of-path';

/** Help for the screen the person is on. One button in the shell serves every screen. */
export function HelpButton({
  side = 'bottom',
  className,
}: {
  readonly side?: 'right' | 'bottom';
  readonly className?: string;
}) {
  const t = useTranslations('knowledge.help');
  const pathname = usePathname();
  const screen = screenOfPath(pathname);
  const staff = useCanReadGuides();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: another page is another screen's help.
  useEffect(() => setOpen(false), [pathname]);
  if (!SHOW_KNOWLEDGE || !staff || !screen) return null;
  return (
    <>
      <Tooltip content={t('open')} side={side}>
        <button
          ref={button}
          type="button"
          aria-label={t('open')}
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
          className={cn(
            'inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-hairline bg-raised text-ink-muted shadow-e1 hover:text-ink',
            className,
          )}
        >
          <CircleHelp aria-hidden className="size-[1.125rem]" />
        </button>
      </Tooltip>
      <HelpSheet
        screen={screen}
        open={open}
        onOpenChange={setOpen}
        onClosed={() => button.current?.focus({ preventScroll: true })}
      />
    </>
  );
}
