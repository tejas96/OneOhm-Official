'use client';

import { useEffect, useState } from 'react';

const WIDE = '(min-width: 640px)';

/**
 * A PDF as a local blob URL (null address: not a PDF). The file routes forbid framing (they
 * are API responses), so the bytes are fetched once and handed to the browser's own PDF
 * viewer. Phones and browsers without a viewer get `failed`, and show a download instead.
 */
export function usePdfUrl(address: string | null) {
  const [state, setState] = useState<{ url: string | null; failed: boolean }>({
    url: null,
    failed: false,
  });
  useEffect(() => {
    setState({ url: null, failed: false });
    if (!address) return;
    if (!window.matchMedia(WIDE).matches || navigator.pdfViewerEnabled === false) {
      setState({ url: null, failed: true });
      return;
    }
    let active = true;
    let created: string | null = null;
    fetch(address, { credentials: 'same-origin' })
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.blob();
      })
      .then((blob) => {
        if (!active) return;
        created = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
        setState({ url: created, failed: false });
      })
      .catch(() => {
        if (active) setState({ url: null, failed: true });
      });
    return () => {
      active = false;
      if (created) URL.revokeObjectURL(created);
    };
  }, [address]);
  return state;
}
