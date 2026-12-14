'use client';

import { useRef } from 'react';

/**
 * A question over a form has no button that opened it, so closing it would leave the
 * keyboard nowhere. `keep` before it opens, `giveBack` when the person goes on typing.
 */
export function useFocusReturn() {
  const last = useRef<HTMLElement | null>(null);
  return {
    keep: () => {
      last.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    },
    // After the question let go of the focus.
    giveBack: () => requestAnimationFrame(() => last.current?.focus()),
  };
}
