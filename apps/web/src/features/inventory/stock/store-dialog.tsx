'use client';

import type { StockLocation } from '@oneohm/api-contracts';
import { Button, Dialog, Field, Input, Textarea, useToast } from '@oneohm/design-system/web';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { type FormEvent, useEffect, useId, useState } from 'react';
import { FormError } from '@/components/form-error';
import { api, expectStatus } from '@/lib/api/api-client';
import { useApiForm } from '@/lib/forms/use-api-form';
import { INVENTORY_KEYS } from '../use-inventory';

const KEYS = ['code', 'name', 'address', 'contactName', 'contactPhone', 'contactEmail'] as const;
type Key = (typeof KEYS)[number];
type Draft = Record<Key, string>;

const draftOf = (store: StockLocation | null): Draft =>
  Object.fromEntries(KEYS.map((key) => [key, store?.[key] ?? ''])) as Draft;

/**
 * Add or edit a store (stock location) with who to call there: printed on dispatch papers
 * and a call button for site crews (catalog spec §3). The code stays once made.
 */
export function StoreDialog({
  store,
  open,
  onClose,
}: {
  /** Null adds a store. */
  readonly store: StockLocation | null;
  readonly open: boolean;
  readonly onClose: () => void;
}) {
  const t = useTranslations('inventory.stores');
  const formId = useId();
  const toast = useToast();
  const client = useQueryClient();
  const form = useApiForm();
  const [draft, setDraft] = useState<Draft>(draftOf(store));
  const { reset } = form;

  useEffect(() => {
    if (!open) return;
    setDraft(draftOf(store));
    reset();
  }, [open, store, reset]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const { code, ...rest } = draft;
    await form.run(
      () =>
        store
          ? expectStatus(
              api.inventory.stock.updateLocation({
                params: { id: store.id },
                body: { ...rest, active: store.active },
              }),
              200,
            )
          : expectStatus(api.inventory.stock.createLocation({ body: { code, ...rest } }), 201),
      async (saved) => {
        await client.invalidateQueries({ queryKey: INVENTORY_KEYS.locations });
        toast({ tone: 'success', title: t('saved'), reference: saved.name });
        onClose();
      },
    );
  };

  const errors = form.fieldErrors;
  const field = (key: Key, extra: Partial<Parameters<typeof Input>[0]> = {}) => (
    <Field
      label={t(`fields.${key}`)}
      error={errors[key]}
      required={key === 'code' || key === 'name'}
    >
      <Input
        value={draft[key]}
        onChange={(event) => setDraft((current) => ({ ...current, [key]: event.target.value }))}
        {...extra}
      />
    </Field>
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title={store ? t('editTitle') : t('addTitle')}
      autoFocusField
      footer={
        <Button type="submit" form={formId} variant="primary" pending={form.pending}>
          {store ? t('save') : t('add')}
        </Button>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-5">
        <div className="grid gap-5 sm:grid-cols-[10rem_minmax(0,1fr)]">
          {field('code', { disabled: Boolean(store), className: 'font-mono uppercase' })}
          {field('name')}
        </div>
        <Field label={t('fields.address')} error={errors.address}>
          <Textarea
            rows={2}
            value={draft.address}
            onChange={(event) =>
              setDraft((current) => ({ ...current, address: event.target.value }))
            }
          />
        </Field>
        <p className="type-overline text-ink-faint uppercase">{t('contactTitle')}</p>
        <div className="grid gap-5 sm:grid-cols-2">
          {field('contactName')}
          {field('contactPhone', { inputMode: 'tel' })}
        </div>
        {field('contactEmail', { type: 'email', inputMode: 'email' })}
        <p className="type-body-sm text-ink-muted">{t('contactHint')}</p>
        <FormError message={form.error} />
      </form>
    </Dialog>
  );
}
