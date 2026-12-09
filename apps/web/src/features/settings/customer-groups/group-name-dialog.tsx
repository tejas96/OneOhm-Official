'use client';

import type { CustomerGroup } from '@oneohm/api-contracts';
import { Button, Dialog, Field, Input, Textarea } from '@oneohm/design-system/web';
import { useTranslations } from 'next-intl';
import { type FormEvent, useEffect, useId, useState } from 'react';
import {
  useChangeCustomerGroup,
  useCreateCustomerGroup,
} from '@/features/customer-groups/use-customer-groups';
import { describeError } from '@/lib/api/api-error';

/** `group: null` adds a group; a group renames it or changes its note. */
export type GroupDraft = { readonly group: CustomerGroup | null };

/** Name a new group, or rename one; a name already used (any case) is refused here. */
export function GroupNameDialog({
  draft,
  onClose,
}: {
  readonly draft: GroupDraft | null;
  readonly onClose: () => void;
}) {
  const t = useTranslations('customerGroups.settings.nameDialog');
  const formId = useId();
  const create = useCreateCustomerGroup();
  const change = useChangeCustomerGroup();
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!draft) return;
    setName(draft.group?.name ?? '');
    setNote(draft.group?.note ?? '');
    setError(null);
  }, [draft]);
  const pending = create.isPending || change.isPending;
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!draft || name.trim().length < 2 || pending) return;
    const body = { name: name.trim(), note: note.trim() || null };
    const done = {
      onSuccess: onClose,
      onError: (caught: unknown) => setError(describeError(caught)),
    };
    if (draft.group) change.mutate({ kind: 'update', id: draft.group.id, body }, done);
    else create.mutate(body, done);
  };
  return (
    <Dialog
      open={draft !== null}
      onOpenChange={(open) => !open && onClose()}
      title={draft?.group ? t('renameTitle') : t('addTitle')}
      autoFocusField
      footer={
        <>
          <Button variant="quiet" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button
            type="submit"
            form={formId}
            variant="primary"
            pending={pending}
            disabled={name.trim().length < 2}
          >
            {t('save')}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-5 pb-2">
        <Field label={t('name')} required error={error}>
          <Input
            value={name}
            maxLength={80}
            onChange={(event) => {
              setName(event.target.value);
              setError(null);
            }}
          />
        </Field>
        <Field label={t('note')} hint={t('noteHint')}>
          <Textarea
            value={note}
            maxLength={300}
            rows={2}
            onChange={(event) => setNote(event.target.value)}
          />
        </Field>
      </form>
    </Dialog>
  );
}
