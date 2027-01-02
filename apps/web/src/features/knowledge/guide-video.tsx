'use client';

import type { KnowledgeFile } from '@oneohm/api-contracts';
import { Button } from '@oneohm/design-system/web';
import { Download } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { knowledgeFileUrl } from './use-knowledge';

/** The guide's video with the browser's own controls; a download when it cannot play here. */
export function GuideVideo({ video }: { readonly video: KnowledgeFile }) {
  const t = useTranslations('knowledge');
  const [failed, setFailed] = useState(false);
  if (failed)
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-hairline bg-raised px-5 py-4">
        <p className="type-body-sm text-ink-muted">{t('guide.videoFailed')}</p>
        <Button asChild size="sm">
          <a href={knowledgeFileUrl(video.id, 'attachment')} download={video.name}>
            <Download aria-hidden className="size-4" />
            {t('file.download')}
          </a>
        </Button>
      </div>
    );
  return (
    // biome-ignore lint/a11y/useMediaCaption: a screen recording; the steps below say the same in words.
    <video
      controls
      playsInline
      preload="metadata"
      src={knowledgeFileUrl(video.id)}
      aria-label={video.name}
      onError={() => setFailed(true)}
      className="aspect-video w-full rounded-xl border border-hairline bg-black object-contain"
    />
  );
}
