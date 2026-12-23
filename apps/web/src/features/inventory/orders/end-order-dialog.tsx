'use client';

import type { PurchaseOrderDetail } from '@oneohm/api-contracts';
import { Button, Dialog } from '@oneohm/design-system/web';
import { formatInr } from '@oneohm/shared';
import { useTranslations } from 'next-intl';
import { useCan } from '@/providers/current-user';
import { useAdvances } from '../../purchasing/use-purchasing';

/** Asked before an order is cancelled or closed short; says what happens to its advances. */
export function EndOrderDialog({
  order,
  step,
  pending,
  onConfirm,
  onClose,
}: {
  readonly order: PurchaseOrderDetail;
  readonly step: 'cancel' | 'close' | null;
  readonly pending: boolean;
  readonly onConfirm: (step: 'cancel' | 'close') => void;
  readonly onClose: () => void;
}) {
  const t = useTranslations('inventory.order.end');
  const canSee = useCan(
    'finance.view',
    'finance.record_payments',
    'finance.approve_payments',
    'procurement.manage',
  );
  const advances = useAdvances('all', order.id, canSee && step !== null);
  const rows = advances.data ?? [];
  const held = rows.reduce((sum, row) => sum + row.openPaise, 0);
  const waiting = rows.filter((row) => row.status === 'pending' || row.status === 'approved');
  return (
    <Dialog
      open={step !== null}
      onOpenChange={(open) => !open && !pending && onClose()}
      title={step ? t(`${step}.title`, { number: order.number }) : ''}
      description={step ? t(`${step}.body`) : undefined}
      footer={
        <>
          <Button variant="quiet" disabled={pending} onClick={onClose}>
            {t('keep')}
          </Button>
          <Button variant="danger" pending={pending} onClick={() => step && onConfirm(step)}>
            {step ? t(`${step}.confirm`) : ''}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3 pb-2 type-body-sm">
        {held > 0 && (
          <p className="text-at-risk">
            {t('held', { vendor: order.vendorName, amount: formatInr(held) })}
          </p>
        )}
        {waiting.length > 0 && (
          <p className="text-ink-muted">{t('waiting', { count: waiting.length })}</p>
        )}
      </div>
    </Dialog>
  );
}
