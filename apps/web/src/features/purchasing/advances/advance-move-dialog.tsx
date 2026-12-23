'use client';

import type { VendorAdvance } from '@oneohm/api-contracts';
import { Button, Dialog, Field, Select, useToast } from '@oneohm/design-system/web';
import { formatInr } from '@oneohm/shared';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { type FormEvent, useEffect, useId, useState } from 'react';
import { FormError } from '@/components/form-error';
import { api, expectStatus } from '@/lib/api/api-client';
import { useApiForm } from '@/lib/forms/use-api-form';
import { useRefreshPurchasing } from '../use-purchasing';

/** The vendor keeps the money for another order: the open advance moves to it. */
export function AdvanceMoveDialog({
  advance,
  onClose,
}: {
  readonly advance: VendorAdvance | null;
  readonly onClose: () => void;
}) {
  const t = useTranslations('purchasing.advances.move');
  const formId = useId();
  const toast = useToast();
  const refresh = useRefreshPurchasing();
  const form = useApiForm();
  const { reset } = form;
  const [orderId, setOrderId] = useState<string | undefined>(undefined);
  const orders = useQuery({
    queryKey: ['inventory', 'orders', 'all'],
    queryFn: () => expectStatus(api.inventory.purchaseOrders.list({ query: {} }), 200),
    enabled: advance !== null,
  });
  const choices = (orders.data ?? []).filter(
    (order) =>
      (order.status === 'sent' || order.status === 'partly_received') &&
      order.vendorId === advance?.vendor.id &&
      order.id !== advance.purchaseOrder.id,
  );

  useEffect(() => {
    if (!advance) return;
    setOrderId(undefined);
    reset();
  }, [advance, reset]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!advance) return;
    await form.run(
      () =>
        expectStatus(
          api.purchasing.advances.move({
            params: { id: advance.id },
            body: { purchaseOrderId: orderId ?? '' },
          }),
          200,
        ),
      async (saved) => {
        await refresh();
        toast({
          tone: 'success',
          title: t('done', { number: saved.number, order: saved.purchaseOrder.number }),
        });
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
          ? t('description', {
              open: formatInr(advance.openPaise),
              order: advance.purchaseOrder.number,
            })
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
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field
          label={t('order')}
          required
          hint={orders.isSuccess && choices.length === 0 ? t('noOrders') : undefined}
          error={form.fieldErrors.purchaseOrderId}
        >
          <Select
            value={orderId}
            onValueChange={setOrderId}
            placeholder={t('pick')}
            options={choices.map((order) => ({
              value: order.id,
              label: `${order.number} · ${formatInr(order.totalPaise)}`,
            }))}
          />
        </Field>
        <FormError message={form.error} />
      </form>
    </Dialog>
  );
}
