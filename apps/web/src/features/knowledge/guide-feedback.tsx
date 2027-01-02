'use client';

import { Button, Card } from '@oneohm/design-system/web';
import { ThumbsDown, ThumbsUp } from 'lucide-react';
import { useTranslations } from 'next-intl';

/** "Was this guide helpful?", and a way to change the answer. */
export function GuideFeedback({
  helpful,
  onAnswer,
}: {
  readonly helpful: boolean | null;
  readonly onAnswer: (helpful: boolean | null) => void;
}) {
  const t = useTranslations('knowledge.guide.feedback');
  return (
    <Card
      aria-label={t('label')}
      className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
    >
      <p aria-live="polite" className="type-body font-medium text-ink">
        {helpful === null ? t('ask') : helpful ? t('thanksYes') : t('thanksNo')}
      </p>
      {helpful === null ? (
        <div className="flex gap-2">
          <Button size="sm" leadingIcon={<ThumbsUp aria-hidden />} onClick={() => onAnswer(true)}>
            {t('yes')}
          </Button>
          <Button
            size="sm"
            leadingIcon={<ThumbsDown aria-hidden />}
            onClick={() => onAnswer(false)}
          >
            {t('no')}
          </Button>
        </div>
      ) : (
        <Button size="sm" variant="quiet" onClick={() => onAnswer(null)}>
          {t('change')}
        </Button>
      )}
    </Card>
  );
}
