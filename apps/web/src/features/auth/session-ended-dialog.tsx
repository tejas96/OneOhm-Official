'use client';

import { Button, Dialog, useToast } from '@oneohm/design-system/web';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { type FormEvent, useEffect, useId, useState } from 'react';
import { FormError } from '@/components/form-error';
import { api, expectStatus } from '@/lib/api/api-client';
import { onSessionEnded, signInAgainPath } from '@/lib/api/session-ended';
import { useApiForm } from '@/lib/forms/use-api-form';
import { useCurrentUser } from '@/providers/current-user';
import { PasswordField } from './password-field';

/**
 * The session ended while a page was open: asks for the password here, over the page, so a
 * half-filled form keeps what was typed (it was lost when the page went to sign-in). Another
 * person must start on the sign-in page, because this page shows what the first one may see.
 */
export function SessionEndedDialog() {
  const t = useTranslations('signIn.again');
  const user = useCurrentUser();
  const toast = useToast();
  const queryClient = useQueryClient();
  const form = useApiForm();
  const formId = useId();
  const [open, setOpen] = useState(false);
  useEffect(() => onSessionEnded(() => setOpen(true)), []);
  const identifier = user.email ?? user.phone;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // Dialogs live inside the page's React tree: this must not submit the form underneath.
    event.stopPropagation();
    if (!identifier) return;
    const password = String(new FormData(event.currentTarget).get('password') ?? '');
    await form.run(
      () => expectStatus(api.auth.signIn({ body: { identifier, password } }), 200),
      async (signedIn) => {
        if (signedIn.user.id !== user.id) {
          window.location.assign('/');
          return;
        }
        setOpen(false);
        toast({ tone: 'success', title: t('done'), description: t('doneBody') });
        await queryClient.invalidateQueries();
      },
    );
  };
  const elsewhere = () =>
    window.location.assign(signInAgainPath(window.location.pathname + window.location.search));

  return (
    <Dialog
      open={open}
      onOpenChange={setOpen}
      title={t('title')}
      description={t('description', { name: user.fullName })}
      size="sm"
      autoFocusField
      footer={
        <>
          <Button variant="quiet" onClick={elsewhere}>
            {t('otherAccount')}
          </Button>
          {identifier && (
            <Button type="submit" form={formId} variant="primary" pending={form.pending}>
              {t('submit')}
            </Button>
          )}
        </>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-4 py-1">
        {identifier && (
          <>
            <input type="hidden" autoComplete="username" value={identifier} readOnly />
            <PasswordField error={form.fieldErrors.password} />
          </>
        )}
        <p className="type-body-sm text-ink-faint">{t('otherAccountNote')}</p>
        <FormError message={form.error} />
      </form>
    </Dialog>
  );
}
