'use client';

import type { GuideDetail } from '@oneohm/api-contracts';
import { Card } from '@oneohm/design-system/web';
import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { GuideSteps } from './guide-steps';
import { GuideVideo } from './guide-video';
import { FileRow } from './rows';

export type GuideContent = Pick<
  GuideDetail,
  'summary' | 'beforeStart' | 'video' | 'steps' | 'files'
>;

/** Everything there is to read in a guide: on its page, in the help sheet, in the preview. */
export function GuideBody({
  guide,
  done,
  onToggle,
  onFile,
}: {
  readonly guide: GuideContent;
  readonly done?: readonly string[];
  readonly onToggle?: (id: string) => void;
  readonly onFile: (id: string) => void;
}) {
  const t = useTranslations('knowledge.guide');
  return (
    <div className="flex min-w-0 flex-col gap-4">
      {guide.summary && (
        <p className="max-w-[68ch] type-body break-words whitespace-pre-line text-ink-muted">
          {guide.summary}
        </p>
      )}
      {guide.video && <GuideVideo key={guide.video.id} video={guide.video} />}
      {guide.beforeStart.length > 0 && (
        <Card className="flex flex-col gap-2.5 px-5 py-4">
          <h2 className="type-overline text-ink-faint uppercase">{t('beforeStart')}</h2>
          <ul className="flex flex-col gap-x-6 gap-y-2 sm:flex-row sm:flex-wrap">
            {guide.beforeStart.map((item) => (
              <li key={item} className="flex min-w-0 items-start gap-2 type-body text-ink">
                <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-on-track" />
                <span className="min-w-0 break-words">{item}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <GuideSteps steps={guide.steps} onToggle={onToggle} {...(done ? { done } : {})} />
      {guide.files.length > 0 && (
        <Card className="flex flex-col gap-1 p-2">
          <h2 className="px-3 pt-3 pb-1 type-overline text-ink-faint uppercase">{t('files')}</h2>
          <ul>
            {guide.files.map((file) => (
              <li key={file.id}>
                <FileRow file={file} onOpen={onFile} />
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
