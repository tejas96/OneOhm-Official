'use client';

import type { Discom, DiscomOffice, DiscomOfficeInput } from '@oneohm/api-contracts';
import { Button, Dialog, Field, Input, Textarea, useToast } from '@oneohm/design-system/web';
import { officeLabel } from '@oneohm/domain';
import { useTranslations } from 'next-intl';
import { type FormEvent, useEffect, useId, useState } from 'react';
import { FormError } from '@/components/form-error';
import { useApiForm } from '@/lib/forms/use-api-form';
import { useSaveDiscomOffice } from './use-discom-offices';

const TEXT_KEYS = [
  'circle',
  'division',
  'subdivision',
  'circleInchargeName',
  'circleInchargePhone',
  'divisionInchargeName',
  'divisionInchargePhone',
  'address',
] as const;
type TextKey = (typeof TEXT_KEYS)[number];

const draftOf = (office: DiscomOffice | null): Record<TextKey, string> =>
  Object.fromEntries(TEXT_KEYS.map((key) => [key, office?.[key] ?? ''])) as Record<TextKey, string>;

/** Add or edit one office of a DISCOM: circle, division, sub-division and who runs them. */
export function OfficeDialog({
  discom,
  office,
  open,
  onClose,
}: {
  readonly discom: Discom;
  /** Null adds a new office. */
  readonly office: DiscomOffice | null;
  readonly open: boolean;
  readonly onClose: () => void;
}) {
  const t = useTranslations('discomSetup.offices');
  const setupT = useTranslations('discomSetup');
  const formId = useId();
  const toast = useToast();
  const form = useApiForm();
  const save = useSaveDiscomOffice(discom.id);
  const [draft, setDraft] = useState<Record<TextKey, string>>(draftOf(office));
  const { reset } = form;

  useEffect(() => {
    if (!open) return;
    setDraft(draftOf(office));
    reset();
  }, [open, office, reset]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const body: DiscomOfficeInput = { ...draft, active: office?.active ?? true };
    await form.run(
      () => save(office?.id ?? null, body),
      (saved) => {
        const name = officeLabel(saved);
        toast({
          title: office ? setupT('saved', { name }) : setupT('added', { name }),
          tone: 'success',
        });
        onClose();
      },
    );
  };

  const errors = form.fieldErrors;
  const text = (key: TextKey, options: { required?: boolean; phone?: boolean } = {}) => (
    <Field label={t(`fields.${key}`)} error={errors[key]} required={options.required ?? false}>
      <Input
        value={draft[key]}
        onChange={(event) => setDraft((current) => ({ ...current, [key]: event.target.value }))}
        {...(options.phone ? { inputMode: 'tel' as const, autoComplete: 'off' } : {})}
      />
    </Field>
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title={office ? t('editTitle') : t('addTitle', { discom: discom.code })}
      description={t('dialogHint')}
      autoFocusField
      footer={
        <Button type="submit" form={formId} variant="primary" pending={form.pending}>
          {office ? setupT('save') : t('add')}
        </Button>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-5">
        <div className="grid gap-5 sm:grid-cols-3">
          {text('circle', { required: true })}
          {text('division', { required: true })}
          {text('subdivision')}
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          {text('circleInchargeName')}
          {text('circleInchargePhone', { phone: true })}
          {text('divisionInchargeName')}
          {text('divisionInchargePhone', { phone: true })}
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
        <FormError message={form.error} />
      </form>
    </Dialog>
  );
}
