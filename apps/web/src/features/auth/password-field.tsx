'use client';

import { Field, IconButton, Input } from '@oneohm/design-system/web';
import { Eye, EyeOff } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

/** The password box of the sign-in forms, with a button that shows what is typed. */
export function PasswordField({ error }: { readonly error: string | undefined }) {
  const t = useTranslations('signIn.form');
  const [shown, setShown] = useState(false);
  return (
    <Field label={t('password')} error={error}>
      <Input
        name="password"
        type={shown ? 'text' : 'password'}
        autoComplete="current-password"
        trailing={
          <IconButton
            size="sm"
            label={shown ? t('hidePassword') : t('showPassword')}
            onClick={() => setShown((now) => !now)}
          >
            {shown ? <EyeOff /> : <Eye />}
          </IconButton>
        }
      />
    </Field>
  );
}
