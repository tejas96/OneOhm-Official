'use client';

import { Button, Dialog } from '@oneohm/design-system/web';
import { useTranslations } from 'next-intl';
import { type ReactNode, useEffect, useState } from 'react';
import { useFocusReturn } from '@/lib/forms/use-focus-return';

/**
 * Asks "Leave without saving?" before a form with typing in it closes (Escape, the X or a
 * click outside). Close the form through `requestClose` and render `guard` inside it. While
 * a save runs the form stays open: leaving would not stop the save.
 */
export function useLeaveGuard({
  dirty,
  busy,
  open,
  onClose,
}: {
  readonly dirty: boolean;
  readonly busy: boolean;
  readonly open: boolean;
  readonly onClose: () => void;
}): { readonly requestClose: () => void; readonly guard: ReactNode } {
  const t = useTranslations('states.leave');
  const [asking, setAsking] = useState(false);
  const focus = useFocusReturn();
  // The form stays mounted while closed, so a question must not wait for the next opening.
  // biome-ignore lint/correctness/useExhaustiveDependencies: every opening and closing resets it
  useEffect(() => setAsking(false), [open]);

  const requestClose = () => {
    if (busy) return;
    if (!dirty) {
      onClose();
      return;
    }
    focus.keep();
    setAsking(true);
  };
  const stay = () => {
    setAsking(false);
    focus.giveBack();
  };
  return {
    requestClose,
    guard: (
      <Dialog
        open={asking}
        onOpenChange={(next) => !next && stay()}
        title={t('title')}
        size="sm"
        footer={
          <>
            <Button variant="quiet" onClick={stay}>
              {t('stay')}
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                setAsking(false);
                onClose();
              }}
            >
              {t('leave')}
            </Button>
          </>
        }
      >
        <p className="type-body-sm text-ink-muted">{t('body')}</p>
      </Dialog>
    ),
  };
}
