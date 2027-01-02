'use client';

import { Button, Dialog } from '@oneohm/design-system/web';
import { useTranslations } from 'next-intl';
import { SystemWarningList } from '../system-warning-list';
import type { SystemWarning } from '../system-warnings';

/** Everything to check, once more before saving: go back and correct it, or go on. */
export function WarningsDialog({
  warnings,
  action,
  onBack,
  onContinue,
}: {
  readonly warnings: readonly SystemWarning[];
  /** The button pressed ("Save draft"); null while the pop-up is closed. */
  readonly action: string | null;
  readonly onBack: () => void;
  readonly onContinue: () => void;
}) {
  const t = useTranslations('quotations.warnings');
  return (
    <Dialog
      open={action !== null}
      onOpenChange={(open) => {
        if (!open) onBack();
      }}
      title={t('title', { count: warnings.length })}
      description={t('description')}
      footer={
        <>
          <Button variant="secondary" onClick={onBack}>
            {t('back')}
          </Button>
          <Button variant="primary" onClick={onContinue}>
            {t('continue', { action: action ?? '' })}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-2">
        <SystemWarningList warnings={warnings} />
      </div>
    </Dialog>
  );
}
