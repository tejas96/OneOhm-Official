'use client';

import { Button, Dialog } from '@oneohm/design-system/web';
import { useTranslations } from 'next-intl';
import { answerQuestion, type CardQuestion } from './card-question';
import { cardWarningMessages } from './card-warning-text';

/**
 * What looks wrong on the card, before it is saved. Closing it in any way means "go back":
 * nothing is saved then.
 */
export function CardSaveDialog({ question }: { readonly question: CardQuestion | null }) {
  const t = useTranslations('costing.warnings');
  const statesT = useTranslations('states');
  const answer = (save: boolean) => answerQuestion(question, save, Date.now());
  return (
    <Dialog
      open={question !== null}
      onOpenChange={(next) => !next && answer(false)}
      title={t('title')}
      footer={
        <>
          <Button variant="quiet" onClick={() => answer(false)}>
            {t('back')}
          </Button>
          <Button variant="primary" onClick={() => answer(true)}>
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
