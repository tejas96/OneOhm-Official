'use client';

import { Button } from '@oneohm/design-system/web';
import { Eye, EyeOff } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { FormError } from '@/components/form-error';
import { api, expectStatus } from '@/lib/api/api-client';
import { useApiForm } from '@/lib/forms/use-api-form';
import { useCan } from '@/providers/current-user';

/**
 * The customer's Aadhaar, masked. Admin, Accounts, Liaisoning and Super Admin
 * (customers.identity) can show it in full; the server logs every reveal.
 */
export function CustomerAadhaar({
  customerId,
  masked,
}: {
  readonly customerId: string;
  readonly masked: string;
}) {
  const t = useTranslations('customers.aadhaar');
  const canReveal = useCan('customers.identity');
  const reveal = useApiForm();
  const [full, setFull] = useState<string | null>(null);

  const show = () =>
    reveal.run(
      () =>
        expectStatus(
          api.customerAadhaar.revealCustomerAadhaar({ params: { id: customerId }, body: {} }),
          200,
        ),
      (result) => setFull(result.aadhaar),
    );

  return (
    <div className="flex flex-col gap-1">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 type-body text-ink-muted">
        <span>{t('label')}</span>
        <span className="font-mono text-ink">{full ? spaced(full) : masked}</span>
        {canReveal &&
          (full ? (
            <Button
              variant="quiet"
              size="sm"
              leadingIcon={<EyeOff />}
              onClick={() => setFull(null)}
            >
              {t('hide')}
            </Button>
          ) : (
            <Button
              variant="quiet"
              size="sm"
              leadingIcon={<Eye />}
              pending={reveal.pending}
              onClick={show}
            >
              {t('show')}
            </Button>
          ))}
      </p>
      {full && (
        <p role="status" className="type-body-sm text-at-risk">
          {t('shownNote')}
        </p>
      )}
      <FormError message={reveal.error} />
    </div>
  );
}

const spaced = (digits: string) => digits.replace(/(\d{4})(?=\d)/g, '$1 ');
