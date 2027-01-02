'use client';

import { Button, Dialog, Field, Textarea, useToast } from '@oneohm/design-system/web';
import { useTranslations } from 'next-intl';
import { type FormEvent, useState } from 'react';
import { FormError } from '@/components/form-error';
import { api, expectStatus } from '@/lib/api/api-client';
import { useApiForm } from '@/lib/forms/use-api-form';

/** "Request a guide": a button and the small form behind it. */
export function RequestGuide({
  start = '',
  variant = 'secondary',
}: {
  /** What the person searched for, so they need not type it again. */
  readonly start?: string;
  readonly variant?: 'secondary' | 'primary';
}) {
  const t = useTranslations('knowledge.ask');
  const toast = useToast();
  const form = useApiForm();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const show = (next: boolean) => {
    if (next) {
      setText(start);
      form.reset();
    }
    setOpen(next);
  };
  const send = (event: FormEvent) => {
    event.preventDefault();
    event.stopPropagation();
    void form.run(
      () => expectStatus(api.knowledge.requestGuide({ body: { text } }), 201),
      () => {
        setOpen(false);
        toast({ title: t('sent'), description: t('sentBody'), tone: 'success' });
      },
    );
  };
  return (
    <>
      <Button variant={variant} onClick={() => show(true)}>
        {t('open')}
      </Button>
      <Dialog
        open={open}
        onOpenChange={show}
        autoFocusField
        title={t('dialogTitle')}
        description={t('dialogBody')}
        footer={
          <>
            <Button variant="quiet" onClick={() => setOpen(false)}>
              {t('cancel')}
            </Button>
            <Button
              type="submit"
              form="request-guide"
              variant="primary"
              pending={form.pending}
              disabled={text.trim().length < 5}
            >
              {t('send')}
            </Button>
          </>
        }
      >
        <form id="request-guide" onSubmit={send} className="flex flex-col gap-3">
          <Field label={t('label')} error={form.fieldErrors.text}>
            <Textarea
              value={text}
              maxLength={300}
              rows={3}
              onChange={(event) => setText(event.target.value)}
            />
          </Field>
          <FormError message={form.error} />
        </form>
      </Dialog>
    </>
  );
}
