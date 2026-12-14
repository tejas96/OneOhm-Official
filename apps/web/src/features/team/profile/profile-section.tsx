'use client';

import { ChevronRight } from 'lucide-react';
import { type ReactNode, useEffect, useRef } from 'react';

/**
 * A section of the person form that folds away (native details/summary, so the keyboard and
 * screen readers work without extra code). `reveal` opens it, e.g. to show an error inside;
 * it never closes a section the person opened.
 */
export function ProfileSection({
  title,
  hint,
  reveal = false,
  children,
}: {
  readonly title: string;
  readonly hint?: string;
  readonly reveal?: boolean;
  readonly children: ReactNode;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (reveal && ref.current) ref.current.open = true;
  }, [reveal]);
  return (
    <details ref={ref} className="group border-t border-hairline pt-6">
      <summary className="flex cursor-pointer list-none flex-col gap-1 rounded-sm [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-1.5 type-overline text-ink-faint uppercase hover:text-ink">
          <ChevronRight aria-hidden className="size-4 transition-transform group-open:rotate-90" />
          {title}
        </span>
        {hint && <span className="type-body-sm text-ink-faint">{hint}</span>}
      </summary>
      <div className="mt-4 flex flex-col gap-5">{children}</div>
    </details>
  );
}
