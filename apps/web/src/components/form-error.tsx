'use client';

import { submittedRecently, watchSubmits } from '@oneohm/design-system/web';
import { CircleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

/**
 * The server's sentence for a whole form, shown above its actions. On a long form (a sheet
 * with many boxes) it can sit below the fold, so it scrolls itself into view when it appears.
 * When boxes already show their own errors, it only points at them, so no error reads
 * twice in two wordings (QA F33).
 */
export function FormError({ message }: { readonly message: string | null }) {
  const t = useTranslations('states');
  const ref = useRef<HTMLParagraphElement>(null);
  const [boxed, setBoxed] = useState(false);
  useEffect(watchSubmits, []);
  // After every render: the boxes' errors are in the page by then.
  useLayoutEffect(() => {
    const form = ref.current?.closest('form') ?? null;
    setBoxed(Boolean(form?.querySelector('[data-field-error]')));
  });
  useEffect(() => {
    const element = ref.current;
    const form = element?.closest('form') ?? null;
    // Only right after Save: a "cannot save yet" note shown while editing stays put.
    if (!message || !element || !submittedRecently(form)) return;
    // A box with its own error is shown first (Field brings it into view).
    if (form?.querySelector('[data-field-error]')) return;
    element.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }, [message]);
  if (!message) return null;
  return (
    <p
      ref={ref}
      role="alert"
      className="flex items-start gap-2 rounded-md bg-overdue-tint px-3 py-2.5 type-body-sm text-overdue"
    >
      <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
      {boxed ? t('checkBoxes') : message}
    </p>
  );
}
