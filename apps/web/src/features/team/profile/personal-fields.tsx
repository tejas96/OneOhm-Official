'use client';

import { Field, Input, Select } from '@oneohm/design-system/web';
import { GENDERS, type Gender, MAX_EXPERIENCE_YEARS } from '@oneohm/domain';
import { todayIn } from '@oneohm/shared';
import { Phone } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { formatPhone } from '@/lib/format/contact';
import type { ProfileDraft } from './profile-draft';
import { ProfileSection } from './profile-section';

const NO_GENDER = 'unset';

/** Birthday, gender, address, emergency phone, joining day, experience and profession. */
export function PersonalFields({
  draft,
  onChange,
  errors,
  savedAlternatePhone,
}: {
  readonly draft: ProfileDraft;
  readonly onChange: (next: ProfileDraft) => void;
  /** Keyed as the API keys them: `profile.pincode`. */
  readonly errors: Readonly<Record<string, string>>;
  /** The saved emergency number, for the call button (E.164); null when none. */
  readonly savedAlternatePhone: string | null;
}) {
  const t = useTranslations('team.profile.personal');
  const today = todayIn();
  const set = (key: keyof ProfileDraft) => (value: string) => onChange({ ...draft, [key]: value });
  const error = (key: string) => errors[`profile.${key}`];
  const fields = [
    'dateOfBirth',
    'addressLine',
    'city',
    'state',
    'pincode',
    'alternatePhone',
    'joinedOn',
    'experienceYears',
    'profession',
  ];
  const hasError = fields.some((key) => error(key) !== undefined);

  return (
    <ProfileSection title={t('title')} hint={t('hint')} reveal={hasError}>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t('dateOfBirth')} error={error('dateOfBirth')}>
          <Input
            type="date"
            max={today}
            value={draft.dateOfBirth}
            onChange={(event) => set('dateOfBirth')(event.target.value)}
          />
        </Field>
        <Field label={t('gender')}>
          <Select<Gender | typeof NO_GENDER>
            value={draft.gender === '' ? NO_GENDER : draft.gender}
            onValueChange={(value) => set('gender')(value === NO_GENDER ? '' : value)}
            options={[
              { value: NO_GENDER, label: t('genderNone') },
              ...GENDERS.map((gender) => ({ value: gender, label: t(`genders.${gender}`) })),
            ]}
          />
        </Field>
      </div>
      <Field label={t('addressLine')} error={error('addressLine')}>
        <Input
          value={draft.addressLine}
          onChange={(event) => set('addressLine')(event.target.value)}
          autoComplete="off"
          maxLength={200}
        />
      </Field>
      <div className="grid gap-5 sm:grid-cols-3">
        <Field label={t('city')} error={error('city')}>
          <Input
            value={draft.city}
            onChange={(event) => set('city')(event.target.value)}
            maxLength={80}
          />
        </Field>
        <Field label={t('state')} error={error('state')}>
          <Input
            value={draft.state}
            onChange={(event) => set('state')(event.target.value)}
            maxLength={60}
          />
        </Field>
        <Field label={t('pincode')} error={error('pincode')}>
          <Input
            inputMode="numeric"
            value={draft.pincode}
            onChange={(event) => set('pincode')(event.target.value)}
            maxLength={7}
            className="font-mono"
          />
        </Field>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label={t('alternatePhone')}
          hint={t('alternatePhoneHint')}
          error={error('alternatePhone')}
        >
          <div className="flex items-center gap-2">
            <Input
              type="tel"
              inputMode="tel"
              value={draft.alternatePhone}
              onChange={(event) => set('alternatePhone')(event.target.value)}
              autoComplete="off"
              className="min-w-0 flex-1"
            />
            {savedAlternatePhone && (
              <a
                href={`tel:${savedAlternatePhone}`}
                aria-label={t('call', { number: formatPhone(savedAlternatePhone) })}
                title={t('call', { number: formatPhone(savedAlternatePhone) })}
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-md border border-rule bg-raised text-accent hover:bg-surface"
              >
                <Phone aria-hidden className="size-4" />
              </a>
            )}
          </div>
        </Field>
        <Field label={t('joinedOn')} hint={t('joinedOnHint')} error={error('joinedOn')}>
          <Input
            type="date"
            max={today}
            value={draft.joinedOn}
            onChange={(event) => set('joinedOn')(event.target.value)}
          />
        </Field>
        <Field label={t('experienceYears')} error={error('experienceYears')}>
          <Input
            type="number"
            inputMode="numeric"
            min={0}
            max={MAX_EXPERIENCE_YEARS}
            step={1}
            value={draft.experienceYears}
            onChange={(event) => set('experienceYears')(event.target.value)}
          />
        </Field>
        <Field label={t('profession')} error={error('profession')}>
          <Input
            value={draft.profession}
            onChange={(event) => set('profession')(event.target.value)}
            maxLength={80}
          />
        </Field>
      </div>
    </ProfileSection>
  );
}
