'use client';

import { Button, Dialog } from '@oneohm/design-system/web';
import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

/** Asks before a visit is cancelled: one click must not tell the customer it is off. */
export function CancelVisitButton({
  told,
  pending,
  onCancel,
}: {
  /** The customer gets a message about it. */
  readonly told: boolean;
  readonly pending: boolean;
  readonly onCancel: () => void;
}) {
  const t = useTranslations('visits');
  const [asking, setAsking] = useState(false);
  return (
    <>
      <Button variant="quiet" leadingIcon={<X />} pending={pending} onClick={() => setAsking(true)}>
        {t('cancel')}
      </Button>
      <Dialog
        open={asking}
        onOpenChange={setAsking}
        title={t('cancelAsk.title')}
        size="sm"
        footer={
          <>
            <Button variant="quiet" onClick={() => setAsking(false)}>
              {t('cancelAsk.keep')}
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                setAsking(false);
                onCancel();
              }}
            >
              {t('cancel')}
            </Button>
          </>
        }
      >
        <p className="type-body-sm text-ink-muted">
          {t(told ? 'cancelAsk.told' : 'cancelAsk.quiet')}
        </p>
      </Dialog>
    </>
  );
}
