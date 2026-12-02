'use client';

import { CircleAlert } from 'lucide-react';
import { useEffect, useRef } from 'react';

/**
 * The server's sentence for a whole form, shown above its actions. On a long form (a sheet
 * with many boxes) it can sit below the fold, so it scrolls itself into view when it appears.
 */
export function FormError({ message }: { readonly message: string | null }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!message || !element) return;
    // A box with its own error is shown first (Field brings it into view).
    if (element.closest('form')?.querySelector('[data-field-error]')) return;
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
      {message}
    </p>
  );
}
