'use client';

import { QUOTATION_NOTES_MAX, type QuotationDetail } from '@oneohm/api-contracts';
import { Button, Dialog, Field, Textarea, useToast } from '@oneohm/design-system/web';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { NotebookPen } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type FormEvent, useState } from 'react';
import { api, expectStatus } from '@/lib/api/api-client';
import { ApiError, describeError } from '@/lib/api/api-error';
import { useCan } from '@/providers/current-user';

/**
 * The quote's free notes: what the site needs or the customer asked for. Sales edits them
 * while the quote is open; once it is accepted, rejected or replaced they are read-only.
 */
export function QuotationNotes({ quotation }: { readonly quotation: QuotationDetail }) {
  const t = useTranslations('quotations.notes');
  const [open, setOpen] = useState(false);
  // A new key on every open: the box starts from the saved notes, with no old error.
  const [round, setRound] = useState(0);
  const editable = useCan('quotations.create') && ['draft', 'sent'].includes(quotation.status);
  const notes = quotation.notes?.trim() ?? '';
  if (!notes && !editable) return null;
  return (
    <section
      aria-label={t('title')}
      className="flex max-w-3xl items-start gap-3 rounded-xl border border-hairline bg-raised px-4 py-3"
    >
      <NotebookPen aria-hidden className="mt-0.5 size-4 shrink-0 text-ink-faint" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="type-body-sm font-medium text-ink">{t('title')}</span>
        <p className="whitespace-pre-wrap break-words type-body-sm text-ink-muted">
          {notes || t('empty')}
        </p>
      </div>
      {editable && (
        <Button
          variant="quiet"
          size="sm"
          onClick={() => {
            setRound((count) => count + 1);
            setOpen(true);
          }}
        >
          {notes ? t('edit') : t('add')}
        </Button>
      )}
      {editable && (
        <NotesDialog key={round} quotation={quotation} open={open} onOpenChange={setOpen} />
      )}
    </section>
  );
}

function NotesDialog({
  quotation,
  open,
  onOpenChange,
}: {
  readonly quotation: QuotationDetail;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations('quotations.notes');
  const toast = useToast();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState(quotation.notes ?? '');
  const save = useMutation({
    mutationFn: () =>
      expectStatus(
        api.quotations.setQuotationNotes({
          params: { id: quotation.id },
          body: { notes: draft.trim() || null },
        }),
        200,
      ),
    onSuccess: (updated) => {
      queryClient.setQueryData(['quotation', quotation.id], updated);
      toast({ tone: 'success', title: t('saved'), reference: updated.number });
      onOpenChange(false);
    },
  });
  const error = save.error;
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    save.mutate();
  };
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('title')}
      description={t('description', { number: quotation.number })}
      autoFocusField
      footer={
        <>
          <Button variant="quiet" onClick={() => onOpenChange(false)}>
            {t('cancel')}
          </Button>
          <Button type="submit" form="quotation-notes" pending={save.isPending}>
            {t('save')}
          </Button>
        </>
      }
    >
      <form id="quotation-notes" onSubmit={submit} className="flex flex-col gap-3">
        <Field
          label={t('label')}
          hint={t('hint')}
          error={
            error instanceof ApiError
              ? (error.fieldErrors.notes ?? describeError(error))
              : error
                ? describeError(error)
                : undefined
          }
        >
          <Textarea
            value={draft}
            maxLength={QUOTATION_NOTES_MAX}
            rows={5}
            onChange={(event) => setDraft(event.target.value)}
          />
        </Field>
      </form>
    </Dialog>
  );
}
