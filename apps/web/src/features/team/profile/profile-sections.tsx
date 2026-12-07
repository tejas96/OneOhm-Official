'use client';

import { useCan } from '@/providers/current-user';
import { FirmFields } from './firm-fields';
import { IdentitySection } from './identity-section';
import { PersonalFields } from './personal-fields';
import type { ProfileDraft } from './profile-draft';

/**
 * The sections under Details in the add and edit forms: Personal for everyone, Reseller
 * firm while a reseller role is ticked, and Identity and bank for people.identity holders
 * once the person exists (it saves on its own, through its own endpoint).
 */
export function ProfileSections({
  draft,
  onChange,
  errors,
  reseller,
  personId,
  savedAlternatePhone = null,
}: {
  readonly draft: ProfileDraft;
  readonly onChange: (next: ProfileDraft) => void;
  readonly errors: Readonly<Record<string, string>>;
  readonly reseller: boolean;
  /** Null while adding: identity and bank are filled in after the person is added. */
  readonly personId: string | null;
  readonly savedAlternatePhone?: string | null;
}) {
  const seesIdentity = useCan('people.identity');
  return (
    <>
      <PersonalFields
        draft={draft}
        onChange={onChange}
        errors={errors}
        savedAlternatePhone={savedAlternatePhone}
      />
      {reseller && <FirmFields draft={draft} onChange={onChange} errors={errors} />}
      {seesIdentity && personId && <IdentitySection personId={personId} />}
    </>
  );
}
