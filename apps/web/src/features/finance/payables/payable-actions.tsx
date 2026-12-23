'use client';

import type { BankPayout, Payable } from '@oneohm/api-contracts';
import { Button } from '@oneohm/design-system/web';
import { Ban, ClipboardCheck, Wallet } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { BillStatusPill } from './bank/bill-status-pill';

/** Money for staff is changed where it comes from (People), not on its bill. */
const cancellable = (bill: Payable) =>
  (bill.status === 'pending' || bill.status === 'approved') &&
  bill.paidPaise === 0 &&
  bill.party !== 'employee';

/** A bill's status and what this person can do with it next. */
export function PayableActions({
  bill,
  latest,
  canAdd,
  mayApprove,
  onReview,
  onView,
  onPay,
  onCancel,
}: {
  readonly bill: Payable;
  readonly latest: BankPayout | undefined;
  readonly canAdd: boolean;
  readonly mayApprove: boolean;
  readonly onReview: (bill: Payable) => void;
  readonly onView: (bill: Payable) => void;
  readonly onPay: (bill: Payable) => void;
  readonly onCancel: (bill: Payable) => void;
}) {
  const t = useTranslations('finance.payables');
  return (
    <span className="flex flex-wrap items-center gap-2">
      <BillStatusPill bill={bill} latest={latest} />
      {bill.status === 'pending' && (mayApprove || canAdd) && (
        <Button
          size="sm"
          variant="secondary"
          leadingIcon={<ClipboardCheck />}
          onClick={() => onReview(bill)}
        >
          {mayApprove ? t('approve') : t('review.title')}
        </Button>
      )}
      {bill.paidPaise > 0 && (
        <Button size="sm" variant="quiet" onClick={() => onView(bill)}>
          {t('payments.open')}
        </Button>
      )}
      {bill.status === 'approved' && canAdd && (
        <Button size="sm" variant="primary" leadingIcon={<Wallet />} onClick={() => onPay(bill)}>
          {t('pay')}
        </Button>
      )}
      {cancellable(bill) && (mayApprove || canAdd) && (
        <Button size="sm" variant="quiet" leadingIcon={<Ban />} onClick={() => onCancel(bill)}>
          {t('cancelBill')}
        </Button>
      )}
    </span>
  );
}
