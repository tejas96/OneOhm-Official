'use client';

import { Button, Dialog } from '@oneohm/design-system/web';
import type { CardWarning } from '@oneohm/domain';
import { useTranslations } from 'next-intl';
import { cardWarningMessages } from './card-warning-text';

/**
 * What looks wrong on the card, before it is saved. Closing it in any way means "go back":
 * nothing is saved then.
 */
export function CardSaveDialog({
  question,
}: {
  readonly question: {
    readonly warnings: readonly CardWarning[];
    readonly answer: (save: boolean) => void;
  } | null;
}) {
  const t = useTranslations('costing.warnings');
  const statesT = useTranslations('states');
  return (
    <Dialog
      open={question !== null}
      onOpenChange={(next) => !next && question?.answer(false)}
      title={t('title')}
      footer={
        <>
          <Button variant="quiet" onClick={() => question?.answer(false)}>
            {t('back')}
          </Button>
          <Button variant="primary" onClick={() => question?.answer(true)}>
            {statesT('saveAnyway')}
          </Button>
        </>
      }
    >
      <ul className="flex list-disc flex-col gap-2 pl-4 type-body text-ink">
        {cardWarningMessages(question?.warnings ?? [], t).map((message) => (
          <li key={message}>{message}</li>
        ))}
      </ul>
    </Dialog>
  );
}
