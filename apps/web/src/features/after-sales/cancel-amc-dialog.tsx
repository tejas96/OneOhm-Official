'use client';

import type { AmcContract } from '@oneohm/api-contracts';
import { Button, Dialog, Field, Textarea, useToast } from '@oneohm/design-system/web';
import { useTranslations } from 'next-intl';
import { type FormEvent, useEffect, useId, useState } from 'react';
import { FormError } from '@/components/form-error';
import { api, expectStatus } from '@/lib/api/api-client';
import { useApiForm } from '@/lib/forms/use-api-form';
import { useRefreshAfterSales } from './use-project-after-sales';

/** Asks why before an AMC is cancelled: it cannot come back, so the reason stays on it. */
export function CancelAmcDialog({
  projectId,
  contract,
  onClose,
}: {
  readonly projectId: string;
  readonly contract: AmcContract | null;
  readonly onClose: () => void;
}) {
  const t = useTranslations('afterSales.project');
  const toast = useToast();
  const refresh = useRefreshAfterSales(projectId);
  const formId = useId();
  const form = useApiForm();
  const { reset } = form;
  const [reason, setReason] = useState('');
  useEffect(() => {
    if (!contract) return;
    setReason('');
    reset();
  }, [contract, reset]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!contract) return;
    await form.run(
      () =>
        expectStatus(
          api.afterSales.cancelAmc({ params: { id: contract.id }, body: { reason } }),
          200,
        ),
      async () => {
        onClose();
        await refresh();
        toast({ tone: 'success', title: t('cancelled') });
      },
    );
  };

  return (
    <Dialog
      open={contract !== null}
      onOpenChange={(open) => !open && onClose()}
      title={t('cancelTitle')}
      description={t('cancelBody')}
      size="sm"
      autoFocusField
      footer={
        <>
          <Button variant="quiet" onClick={onClose}>
            {t('keep')}
          </Button>
          <Button type="submit" form={formId} variant="danger" pending={form.pending}>
            {t('cancel')}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-4 py-1">
        <Field label={t('cancelReason')} required error={form.fieldErrors.reason}>
          <Textarea rows={3} value={reason} onChange={(event) => setReason(event.target.value)} />
        </Field>
        <FormError message={form.error} />
      </form>
    </Dialog>
  );
}
