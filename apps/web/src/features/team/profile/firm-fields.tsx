'use client';

import { Field, Input } from '@oneohm/design-system/web';
import { useTranslations } from 'next-intl';
import type { ProfileDraft } from './profile-draft';
import { ProfileSection } from './profile-section';

/**
 * The reseller's firm: company, code, contact person and GSTIN. Rendered only while a
 * reseller role is ticked; it opens as it appears so the boxes are seen.
 */
export function FirmFields({
  draft,
  onChange,
  errors,
}: {
  readonly draft: ProfileDraft;
  readonly onChange: (next: ProfileDraft) => void;
  readonly errors: Readonly<Record<string, string>>;
}) {
  const t = useTranslations('team.profile.firm');
  const set = (key: keyof ProfileDraft) => (value: string) => onChange({ ...draft, [key]: value });
  const error = (key: string) => errors[`profile.firm.${key}`];
  return (
    <ProfileSection title={t('title')} hint={t('hint')} reveal>
      {errors['profile.firm'] && (
        <p role="alert" className="type-body-sm text-overdue">
          {errors['profile.firm']}
        </p>
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t('name')} error={error('name')}>
          <Input
            value={draft.firmName}
            onChange={(event) => set('firmName')(event.target.value)}
            maxLength={120}
          />
        </Field>
        <Field label={t('code')} error={error('code')}>
          <Input
            value={draft.firmCode}
            onChange={(event) => set('firmCode')(event.target.value)}
            maxLength={30}
            className="font-mono"
          />
        </Field>
        <Field label={t('contactPerson')} error={error('contactPerson')}>
          <Input
            value={draft.firmContactPerson}
            onChange={(event) => set('firmContactPerson')(event.target.value)}
            maxLength={80}
          />
        </Field>
        <Field label={t('gstin')} error={error('gstin')}>
          <Input
            value={draft.firmGstin}
            onChange={(event) => set('firmGstin')(event.target.value.toUpperCase())}
            maxLength={15}
            autoCapitalize="characters"
            className="font-mono"
          />
        </Field>
      </div>
    </ProfileSection>
  );
}
