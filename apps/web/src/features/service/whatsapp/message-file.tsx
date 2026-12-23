'use client';

import type { ChatFile } from '@oneohm/api-contracts';
import { FileText, Lock } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { documentThumbUrl, documentUrl } from '@/lib/api/upload';

/** The photo, paper, video or voice note itself; it is also kept under Documents. */
export function MessageFile({ file }: { readonly file: ChatFile }) {
  const t = useTranslations('service.whatsapp');
  const [hidden, setHidden] = useState(false);
  const url = documentUrl(file.id);
  // An identity paper opens only for people with that right; others see that it is one.
  if (hidden)
    return (
      <span className="inline-flex items-center gap-2 text-ink-muted">
        <Lock aria-hidden className="size-4 shrink-0" />
        {t('cannotOpen')}
      </span>
    );
  if (file.contentType.startsWith('image/'))
    return (
      <a href={url} target="_blank" rel="noopener" className="block">
        {/* biome-ignore lint/performance/noImgElement: a stored file streamed by the API */}
        <img
          src={documentThumbUrl(file.id)}
          alt={file.name}
          onError={() => setHidden(true)}
          className="max-h-56 rounded-lg object-cover"
        />
      </a>
    );
  if (file.contentType.startsWith('audio/'))
    return (
      // biome-ignore lint/a11y/useMediaCaption: a customer's voice note has no captions
      <audio
        controls
        preload="none"
        src={url}
        onError={() => setHidden(true)}
        className="w-64 max-w-full"
      />
    );
  if (file.contentType.startsWith('video/'))
    return (
      // biome-ignore lint/a11y/useMediaCaption: a customer's video has no captions
      <video controls preload="metadata" src={url} className="max-h-72 max-w-full rounded-lg" />
    );
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener"
      className="inline-flex items-center gap-2 text-accent underline underline-offset-2"
    >
      <FileText aria-hidden className="size-4 shrink-0" />
      {file.name}
    </a>
  );
}
