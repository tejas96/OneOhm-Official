'use client';

import type { QuotationDetail } from '@oneohm/api-contracts';
import { cn } from '@oneohm/design-system/web';
import { useTranslations } from 'next-intl';

/** Under a sent quotation: whether its message really went out to the customer. */
export function DeliveryNote({ quotation }: { readonly quotation: QuotationDetail }) {
  const t = useTranslations('quotations.detail.delivery');
  const { delivery } = quotation;
  if (quotation.status !== 'sent' || !delivery) return null;
  const { state, channel } = delivery;
  return (
    <p
      className={cn(
        '-mt-4 max-w-3xl type-body-sm',
        state === 'not_sent' ? 'text-at-risk' : 'text-ink-muted',
      )}
    >
      {state === 'sent' ? t(channel === 'sms' ? 'sentSms' : 'sent') : t(state)}
    </p>
  );
}
