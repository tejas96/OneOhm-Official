'use client';

import type { RateCardSettings } from '@oneohm/api-contracts';
import { Button, Field, Input, Select, Sheet } from '@oneohm/design-system/web';
import {
  isBuiltInStructureType,
  offeredStructureKinds,
  structureKinds,
  withStructureKind,
} from '@oneohm/domain';
import { useTranslations } from 'next-intl';
import { type FormEvent, useEffect, useId, useState } from 'react';
import { FormError } from '@/components/form-error';
import { useLeaveGuard } from '@/components/leave-guard';
import { useCardSaver } from './use-card-saver';

type Named = { readonly name?: string | undefined };

/** A structure kind's name in Settings: its own name, else the built-in words, else its key. */
export function useKindName(): (key: string, site: Named | undefined) => string {
  const typeT = useTranslations('costing.sites.types');
  return (key, site) => site?.name?.trim() || (isBuiltInStructureType(key) ? typeT(key) : key);
}

/**
 * Adds a structure kind: named by the owner, set up as a copy of another kind (parts,
 * crew, cable routes and all) so it prices straight away. Its key comes from the name.
 */
export function AddStructureKind({
  settings,
  open,
  onClose,
  onAdded,
}: {
  readonly settings: RateCardSettings;
  readonly open: boolean;
  readonly onClose: () => void;
  readonly onAdded: (key: string, saved: RateCardSettings) => void;
}) {
  const t = useTranslations('costing.sites.add');
  const nameOf = useKindName();
  const formId = useId();
  const card = settings.rates;
  const { save, form, sheetError, dialog } = useCardSaver();
  const first = offeredStructureKinds(card)[0]?.key ?? 'rcc_elevated';
  const [name, setName] = useState('');
  const [from, setFrom] = useState(first);
  const { reset } = form;

  useEffect(() => {
    if (!open) return;
    setName('');
    setFrom(first);
    reset();
  }, [open, reset, first]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (name.trim().length < 2) return;
    const added = withStructureKind(card, name, from);
    const saved = await save(added.card, settings);
    if (saved) onAdded(added.key, saved);
  };
  const { requestClose, guard } = useLeaveGuard({
    dirty: name.trim() !== '',
    busy: form.pending,
    open,
    onClose,
  });
  const errors = [...new Set(Object.values(form.fieldErrors))];

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => !next && requestClose()}
      title={t('title')}
      description={t('description')}
      footer={
        <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
          <FormError message={sheetError} />
          <Button
            variant="primary"
            type="submit"
            form={formId}
            pending={form.pending}
            disabled={name.trim().length < 2}
            className="sm:ml-auto"
          >
            {t('submit')}
          </Button>
        </div>
      }
    >
      <form
        id={formId}
        onSubmit={submit}
        noValidate
        className="flex flex-col gap-6 px-5 py-6 sm:px-6"
      >
        {errors.length > 0 && (
          <ul className="rounded-lg bg-blocked-tint px-4 py-3 type-body-sm text-blocked">
            {errors.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        )}
        <Field label={t('name')} hint={t('nameHint')} required>
          <Input value={name} maxLength={60} onChange={(event) => setName(event.target.value)} />
        </Field>
        <Field label={t('from')} hint={t('fromHint')}>
          <Select
            value={from}
            onValueChange={setFrom}
            options={structureKinds(card).map((kind) => ({
              value: kind.key,
              label: nameOf(kind.key, kind.site),
            }))}
          />
        </Field>
      </form>
      {dialog}
      {guard}
    </Sheet>
  );
}
