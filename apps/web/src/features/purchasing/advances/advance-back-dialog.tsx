'use client';

import type { VendorAdvance } from '@oneohm/api-contracts';
import { Button, Dialog, Field, Input, Select, useToast } from '@oneohm/design-system/web';
import { formatInr, todayIn } from '@oneohm/shared';
import { useTranslations } from 'next-intl';
import { type FormEvent, useEffect, useId, useState } from 'react';
import { FormError } from '@/components/form-error';
import { api, expectStatus } from '@/lib/api/api-client';
import { useApiForm } from '@/lib/forms/use-api-form';
import { NumberInput } from '../../settings/number-input';
import { useRefreshPurchasing } from '../use-purchasing';

const METHODS = ['bank_transfer', 'upi', 'cheque', 'cash'] as const;
type Method = (typeof METHODS)[number];

/** The goods will not come and the vendor sent the advance back: all that is open, or a part. */
export function AdvanceBackDialog({
  advance,
  onClose,
}: {
  readonly advance: VendorAdvance | null;
  readonly onClose: () => void;
}) {
  const t = useTranslations('purchasing.advances.back');
  const methodT = useTranslations('finance.methods');
  const formId = useId();
  const toast = useToast();
  const refresh = useRefreshPurchasing();
  const form = useApiForm();
  const [amount, setAmount] = useState<number | null>(null);
  const [method, setMethod] = useState<Method>('bank_transfer');
  const [receivedOn, setReceivedOn] = useState(todayIn());
  const [reference, setReference] = useState('');
  const { reset } = form;

  useEffect(() => {
    if (!advance) return;
    setAmount(advance.openPaise);
    setReceivedOn(todayIn());
    setReference('');
    reset();
  }, [advance, reset]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!advance) return;
    await form.run(
      () =>
        expectStatus(
          api.purchasing.advances.refund({
            params: { id: advance.id },
            body: { amountPaise: amount ?? 0, method, receivedOn, reference },
          }),
          200,
        ),
      async (saved) => {
        await refresh();
        toast({ tone: 'success', title: t('done', { number: saved.number }) });
        onClose();
      },
    );
  };

  return (
    <Dialog
      open={advance !== null}
      onOpenChange={(open) => !open && onClose()}
      title={t('title')}
      description={
        advance
          ? t('description', { vendor: advance.vendor.name, open: formatInr(advance.openPaise) })
          : undefined
      }
      footer={
        <>
          <Button type="button" variant="quiet" onClick={onClose}>
            {t('dismiss')}
          </Button>
          <Button type="submit" form={formId} variant="primary" pending={form.pending}>
            {t('submit')}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        <Field label={t('amount')} required error={form.fieldErrors.amountPaise}>
          <NumberInput unit="paise" value={amount} onValueChange={setAmount} />
        </Field>
        <Field label={t('method')} error={form.fieldErrors.method}>
          <Select
            value={method}
            onValueChange={setMethod}
            options={METHODS.map((value) => ({ value, label: methodT(value) }))}
          />
        </Field>
        <Field label={t('receivedOn')} required error={form.fieldErrors.receivedOn}>
          <Input
            type="date"
            max={todayIn()}
            value={receivedOn}
            onChange={(event) => setReceivedOn(event.target.value)}
          />
        </Field>
        <Field label={t('reference')} error={form.fieldErrors.reference}>
          <Input value={reference} onChange={(event) => setReference(event.target.value)} />
        </Field>
        <div className="sm:col-span-2">
          <FormError message={form.error} />
        </div>
      </form>
    </Dialog>
  );
}
