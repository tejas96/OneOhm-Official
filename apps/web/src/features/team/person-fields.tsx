'use client';

import type { Role } from '@oneohm/api-contracts';
import { Field, Input } from '@oneohm/design-system/web';
import { useTranslations } from 'next-intl';
import type { PersonDraft } from './person-draft';
import { RolePicker } from './role-picker';

/** Name, sign-in details and roles: the same fields to add or edit a person. */
export function PersonFields({
  draft,
  onChange,
  roles,
  errors,
  phoneRequired = false,
  signInLocked = false,
}: {
  readonly draft: PersonDraft;
  readonly onChange: (next: PersonDraft) => void;
  readonly roles: readonly Role[];
  readonly errors: Readonly<Record<string, string>>;
  /** New people need a mobile number: it is how they sign in and set a password. */
  readonly phoneRequired?: boolean;
  /** Their role is beyond the editor's own permissions: how they sign in stays as it is. */
  readonly signInLocked?: boolean;
}) {
  const t = useTranslations('team.form');
  const set = (key: keyof Omit<PersonDraft, 'roleIds'>) => (value: string) =>
    onChange({ ...draft, [key]: value });
  return (
    <div className="flex flex-col gap-5">
      <Field label={t('fullName')} error={errors.fullName} required>
        <Input
          value={draft.fullName}
          onChange={(event) => set('fullName')(event.target.value)}
          autoComplete="off"
        />
      </Field>
      {signInLocked && <p className="type-body-sm text-ink-muted">{t('signInLocked')}</p>}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t('email')} hint={t('emailHint')} error={errors.email}>
          <Input
            type="email"
            value={draft.email}
            disabled={signInLocked}
            onChange={(event) => set('email')(event.target.value)}
            autoComplete="off"
          />
        </Field>
        <Field
          label={t('phone')}
          hint={t('phoneHint')}
          error={errors.phone}
          required={phoneRequired}
        >
          <Input
            type="tel"
            inputMode="tel"
            value={draft.phone}
            disabled={signInLocked}
            onChange={(event) => set('phone')(event.target.value)}
            autoComplete="off"
          />
        </Field>
        <Field label={t('employeeCode')} error={errors.employeeCode}>
          <Input
            value={draft.employeeCode}
            disabled={signInLocked}
            onChange={(event) => set('employeeCode')(event.target.value)}
            className="font-mono"
          />
        </Field>
        <Field label={t('designation')} error={errors.designation}>
          <Input
            value={draft.designation}
            onChange={(event) => set('designation')(event.target.value)}
          />
        </Field>
      </div>
      <RolePicker
        roles={roles}
        value={draft.roleIds}
        onChange={(roleIds) => onChange({ ...draft, roleIds })}
        error={errors.roleIds}
      />
    </div>
  );
}
