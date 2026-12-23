'use client';

import { Button, Dialog } from '@oneohm/design-system/web';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { hasUnsaved, holdUnsaved, leaveSafely, onLeaveAsked } from '@/lib/forms/leave-page';

/** Put beside a form's Save button: while `dirty`, leaving the page asks first. */
export function UnsavedMark({ dirty }: { readonly dirty: boolean }) {
  useEffect(() => (dirty ? holdUnsaved() : undefined), [dirty]);
  return null;
}

/** The address of a plain click on a link inside OneOhm; null for anything else. */
function linkClicked(event: MouseEvent): string | null {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
    return null;
  const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
  if (!(link instanceof HTMLAnchorElement) || link.target === '_blank' || link.download)
    return null;
  const { origin, pathname, search, hash } = new URL(link.href);
  return origin === window.location.origin ? `${pathname}${search}${hash}` : null;
}

/**
 * Asks "Leave without saving?" when a menu link, a settings tab or closing the browser tab
 * would lose typing in a form that is part of the page. Mounted once, for the whole app.
 */
export function UnsavedGuard() {
  const t = useTranslations('states.leave');
  const router = useRouter();
  const [leaving, setLeaving] = useState<{ readonly go: () => void } | null>(null);

  useEffect(() => onLeaveAsked((go) => setLeaving({ go })), []);
  useEffect(() => {
    const closing = (event: BeforeUnloadEvent) => {
      if (hasUnsaved()) event.preventDefault();
    };
    const clicked = (event: MouseEvent) => {
      if (!hasUnsaved()) return;
      const href = linkClicked(event);
      if (!href) return;
      event.preventDefault();
      event.stopPropagation();
      leaveSafely(() => router.push(href));
    };
    window.addEventListener('beforeunload', closing);
    // Before the link's own handler, which would leave at once.
    document.addEventListener('click', clicked, true);
    return () => {
      window.removeEventListener('beforeunload', closing);
      document.removeEventListener('click', clicked, true);
    };
  }, [router]);

  return (
    <Dialog
      open={leaving !== null}
      onOpenChange={(open) => !open && setLeaving(null)}
      title={t('title')}
      size="sm"
      footer={
        <>
          <Button variant="quiet" onClick={() => setLeaving(null)}>
            {t('stay')}
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              setLeaving(null);
              leaving?.go();
            }}
          >
            {t('leave')}
          </Button>
        </>
      }
    >
      <p className="type-body-sm text-ink-muted">{t('body')}</p>
    </Dialog>
  );
}
