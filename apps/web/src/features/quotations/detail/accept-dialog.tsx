'use client';

import type { QuotationDetail } from '@oneohm/api-contracts';
import { Button, Dialog } from '@oneohm/design-system/web';
import { formatInr } from '@oneohm/shared';
import { useTranslations } from 'next-intl';

/**
 * "Mark accepted" locks the price and wins the lead, and it sits where Send was a moment
 * ago, so it asks once before it does that (QA A-33).
 */
export function AcceptDialog({
  quotation,
  open,
  onOpenChange,
  pending,
  onConfirm,
}: {
  readonly quotation: QuotationDetail;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly pending: boolean;
  readonly onConfirm: () => void;
}) {
  const t = useTranslations('quotations.accept');
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('title', { number: quotation.number })}
      description={t('description')}
      footer={
        <>
          <Button variant="quiet" disabled={pending} onClick={() => onOpenChange(false)}>
            {t('cancel')}
          </Button>
          <Button variant="primary" pending={pending} onClick={onConfirm}>
            {t('confirm')}
          </Button>
        </>
      }
    >
      <p className="type-body text-ink">
        {t('amount', {
          customer: quotation.customer.name,
          amount: formatInr(quotation.totalPaise),
        })}
      </p>
    </Dialog>
  );
}
