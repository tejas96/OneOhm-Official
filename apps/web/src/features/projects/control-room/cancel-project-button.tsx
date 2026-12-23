'use client';

import type { ProjectDetail } from '@oneohm/api-contracts';
import { Button, Dialog, Field, Textarea, useToast } from '@oneohm/design-system/web';
import { useQueryClient } from '@tanstack/react-query';
import { Ban } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { FormError } from '@/components/form-error';
import { api, expectStatus } from '@/lib/api/api-client';
import { useApiForm } from '@/lib/forms/use-api-form';
import { useCan } from '@/providers/current-user';

/** "Cancel project" for a customer who steps back (QA A-40): what it does, then a reason. */
export function CancelProjectButton({ project }: { readonly project: ProjectDetail }) {
  const t = useTranslations('projects.cancel');
  const canCancel = useCan('projects.manage');
  const queryClient = useQueryClient();
  const toast = useToast();
  const form = useApiForm();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  if (!canCancel || project.status !== 'active') return null;

  const close = () => {
    form.reset();
    setReason('');
    setOpen(false);
  };
  const confirm = () =>
    form.run(
      () =>
        expectStatus(
          api.projects.cancelProject({ params: { id: project.id }, body: { reason } }),
          200,
        ),
      () => {
        toast({ tone: 'success', title: t('done', { code: project.code }) });
        close();
        // Its tasks, dues, visits and stock change on many screens at once.
        void queryClient.invalidateQueries();
      },
    );

  return (
    <>
      <Button variant="quiet" size="sm" leadingIcon={<Ban />} onClick={() => setOpen(true)}>
        {t('button')}
      </Button>
      <Dialog
        open={open}
        onOpenChange={(next) => (next ? setOpen(true) : close())}
        title={t('title', { code: project.code })}
        size="sm"
        footer={
          <>
            <Button variant="quiet" onClick={close}>
              {t('keep')}
            </Button>
            <Button
              variant="danger"
              pending={form.pending}
              disabled={reason.trim().length < 3}
              onClick={confirm}
            >
              {t('confirm')}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <p className="type-body text-ink-muted">{t('body')}</p>
          <Field label={t('reason')} hint={t('reasonHint')} error={form.fieldErrors.reason}>
            <Textarea rows={2} value={reason} onChange={(event) => setReason(event.target.value)} />
          </Field>
          <FormError message={form.error} />
        </div>
      </Dialog>
    </>
  );
}
