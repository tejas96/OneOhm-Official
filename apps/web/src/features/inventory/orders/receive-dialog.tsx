'use client';

import type { PurchaseOrderDetail } from '@oneohm/api-contracts';
import { Button, Dialog, Field, Input, Select, useToast } from '@oneohm/design-system/web';
import { parseSerials } from '@oneohm/domain';
import { todayIn } from '@oneohm/shared';
import { useTranslations } from 'next-intl';
import { type FormEvent, useEffect, useId, useState } from 'react';
import { FormError } from '@/components/form-error';
import { api, expectStatus } from '@/lib/api/api-client';
import { describeError } from '@/lib/api/api-error';
import { uploadDcrCertificate } from '@/lib/api/upload';
import { useApiForm } from '@/lib/forms/use-api-form';
import { NumberInput } from '../../settings/number-input';
import { formatQuantity, useLocations, useRefreshInventory } from '../use-inventory';
import { type LineEntry, ReceiveLine } from './receive-line';
import { useOrderDcr, useRefreshOrderDcr } from './use-order-dcr';

/**
 * Records what arrived: quantities, a serial per unit, the vendor's invoice total (checked
 * against the order on the bill), and for DCR panels the cell details and certificate.
 */
export function ReceiveDialog({
  order,
  onClose,
}: {
  readonly order: PurchaseOrderDetail | null;
  readonly onClose: () => void;
}) {
  const t = useTranslations('inventory.receive');
  const formId = useId();
  const toast = useToast();
  const refresh = useRefreshInventory();
  const locations = useLocations();
  const form = useApiForm();
  const [receivedOn, setReceivedOn] = useState(todayIn());
  const [location, setLocation] = useState<string | undefined>(undefined);
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [invoiceDate, setInvoiceDate] = useState('');
  const [invoicePaise, setInvoicePaise] = useState<number | null>(null);
  const [certificate, setCertificate] = useState<File | null>(null);
  const dcrLines = new Set(useOrderDcr(order?.id).data?.dcrLineIds ?? []);
  const refreshDcr = useRefreshOrderDcr();
  const [entries, setEntries] = useState<Record<string, LineEntry>>({});
  const { reset } = form;
  const open = (order?.lines ?? []).filter((line) => line.quantity - line.receivedQuantity > 0);

  useEffect(() => {
    if (!order) return;
    setReceivedOn(todayIn());
    setInvoiceNumber('');
    setInvoiceDate('');
    setInvoicePaise(null);
    setCertificate(null);
    setEntries(
      Object.fromEntries(
        order.lines.map((line) => [
          line.id,
          {
            quantity: formatQuantity(Math.max(0, line.quantity - line.receivedQuantity)),
            serials: '',
            cellManufacturer: '',
            cellInvoiceNumber: '',
            rejected: '',
            rejectionReason: '',
          },
        ]),
      ),
    );
    reset();
  }, [order, reset]);

  const update = (id: string, patch: Partial<LineEntry>) =>
    setEntries((current) => ({ ...current, [id]: { ...(current[id] as LineEntry), ...patch } }));
  const chosenLocation = location ?? locations.data?.find((entry) => entry.active)?.id ?? null;
  const quantityOf = (id: string) => Number(entries[id]?.quantity.replace(/,/g, '') ?? 0);
  const rejectedOf = (id: string) => Number(entries[id]?.rejected.replace(/,/g, '') ?? 0) || 0;
  const submitted = open.filter((line) => quantityOf(line.id) > 0 || rejectedOf(line.id) > 0);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!order) return;
    const lines = submitted
      .map((line) => ({ line, entry: entries[line.id] }))
      .map(({ line, entry }) => ({
        lineId: line.id,
        quantity: quantityOf(line.id),
        serials: line.serialised ? parseSerials(entry?.serials ?? '') : [],
        cellManufacturer: line.category === 'panel' ? (entry?.cellManufacturer ?? '') : '',
        cellInvoiceNumber: line.category === 'panel' ? (entry?.cellInvoiceNumber ?? '') : '',
        rejectedQuantity: rejectedOf(line.id),
        rejectionReason: entry?.rejectionReason ?? '',
      }));
    await form.run(
      () =>
        expectStatus(
          api.inventory.purchaseOrders.receive({
            params: { id: order.id },
            body: {
              locationId: chosenLocation,
              receivedOn,
              vendorInvoiceNumber: invoiceNumber,
              vendorInvoiceDate: invoiceDate || null,
              vendorInvoicePaise: invoicePaise,
              notes: '',
              lines,
            },
          }),
          201,
        ),
      async (saved) => {
        const receipt = saved.receipts.find(
          (row) => !order.receipts.some((old) => old.id === row.id),
        );
        if (certificate && receipt) {
          try {
            await uploadDcrCertificate(receipt.id, certificate);
          } catch (error) {
            toast({
              tone: 'error',
              title: t('certificateFailed', { reason: describeError(error) }),
            });
          }
        }
        await refreshDcr(order.id);
        await refresh(saved.projectId);
        toast({ tone: 'success', title: t('saved', { number: saved.number }) });
        onClose();
      },
    );
  };

  const errors = form.fieldErrors;
  return (
    <Dialog
      open={order !== null}
      onOpenChange={(next) => !next && onClose()}
      title={order ? t('title', { number: order.number }) : ''}
      description={t('description')}
      size="lg"
      footer={
        <Button type="submit" form={formId} variant="primary" pending={form.pending}>
          {t('save')}
        </Button>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-5">
        <FormError message={errors.lines ? t('nothing') : form.error} />
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label={t('receivedOn')} error={errors.receivedOn} required>
            <Input
              type="date"
              max={todayIn()}
              value={receivedOn}
              onChange={(e) => setReceivedOn(e.target.value)}
            />
          </Field>
          <Field label={t('location')} error={errors.locationId}>
            <Select
              value={chosenLocation ?? undefined}
              onValueChange={setLocation}
              options={(locations.data ?? [])
                .filter((entry) => entry.active)
                .map((entry) => ({ value: entry.id, label: entry.name }))}
              label={t('location')}
            />
          </Field>
          <Field label={t('invoiceNumber')} error={errors.vendorInvoiceNumber}>
            <Input value={invoiceNumber} onChange={(e) => setInvoiceNumber(e.target.value)} />
          </Field>
          <Field label={t('invoiceDate')} error={errors.vendorInvoiceDate}>
            <Input
              type="date"
              max={todayIn()}
              value={invoiceDate}
              onChange={(e) => setInvoiceDate(e.target.value)}
            />
          </Field>
          <Field
            label={t('invoiceAmount')}
            hint={t('invoiceAmountHint')}
            error={errors.vendorInvoicePaise}
          >
            <NumberInput unit="paise" value={invoicePaise} onValueChange={setInvoicePaise} />
          </Field>
          {open.some((line) => dcrLines.has(line.id)) && (
            <Field label={t('certificate')} hint={t('certificateHint')}>
              <Input
                type="file"
                accept="application/pdf,image/jpeg,image/png,image/webp,image/heic"
                onChange={(e) => setCertificate(e.target.files?.[0] ?? null)}
              />
            </Field>
          )}
        </div>
        {open.map((line) => {
          const position = submitted.findIndex((entry) => entry.id === line.id);
          return (
            <ReceiveLine
              key={line.id}
              line={line}
              dcr={dcrLines.has(line.id)}
              entry={entries[line.id]}
              error={(key) => (position >= 0 ? errors[`lines.${position}.${key}`] : undefined)}
              onChange={(patch) => update(line.id, patch)}
            />
          );
        })}
      </form>
    </Dialog>
  );
}
