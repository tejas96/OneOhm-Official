'use client';

import type { PersonIdentity } from '@oneohm/api-contracts';
import { Field, Input } from '@oneohm/design-system/web';
import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { useIfscLookup } from '@/features/inventory/vendors/bank-check';
import type { IdentityDraft } from './identity-draft';

/** Masked numbers are not autofilled, spell-checked or remembered by the browser. */
const PRIVATE = { autoComplete: 'off', spellCheck: false, 'data-1p-ignore': true } as const;

/**
 * The boxes to change Aadhaar, PAN, GSTIN and the salary bank account. Empty number boxes
 * keep what is saved; the IFSC fills in the bank name once the branch is found.
 */
export function IdentityFields({
  draft,
  onChange,
  errors,
  saved,
}: {
  readonly draft: IdentityDraft;
  readonly onChange: (next: IdentityDraft) => void;
  /** Sentences keyed by body field (`bankIfsc`). */
  readonly errors: Readonly<Record<string, string>>;
  /** The masked view, for the "leave empty to keep" hints. */
  readonly saved: PersonIdentity | null;
}) {
  const t = useTranslations('team.profile.identity');
  const set = (key: keyof IdentityDraft) => (value: string) => onChange({ ...draft, [key]: value });
  const keep = (masked: string | null | undefined) =>
    masked ? t('keepHint', { masked }) : undefined;
  const ifsc = useIfscLookup(draft.bankIfsc);
  const foundBank = ifsc.kind === 'found' ? ifsc.branch.bank : null;

  // The bank name follows a found IFSC unless one is already typed.
  useEffect(() => {
    if (foundBank && draft.bankName.trim() === '') onChange({ ...draft, bankName: foundBank });
  }, [foundBank, draft, onChange]);

  const ifscHint =
    ifsc.kind === 'found'
      ? t('ifscFound', { bank: ifsc.branch.bank, branch: ifsc.branch.branch })
      : undefined;

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t('aadhaar')} hint={keep(saved?.aadhaar)} error={errors.aadhaar}>
          <Input
            {...PRIVATE}
            inputMode="numeric"
            maxLength={14}
            value={draft.aadhaar}
            onChange={(event) => set('aadhaar')(event.target.value)}
            className="font-mono"
          />
        </Field>
        <Field label={t('pan')} hint={keep(saved?.pan)} error={errors.pan}>
          <Input
            {...PRIVATE}
            maxLength={10}
            autoCapitalize="characters"
            value={draft.pan}
            onChange={(event) => set('pan')(event.target.value.toUpperCase())}
            className="font-mono"
          />
        </Field>
        <Field label={t('gstin')} error={errors.gstin}>
          <Input
            {...PRIVATE}
            maxLength={15}
            autoCapitalize="characters"
            value={draft.gstin}
            onChange={(event) => set('gstin')(event.target.value.toUpperCase())}
            className="font-mono"
          />
        </Field>
        <Field label={t('bankAccountName')} error={errors.bankAccountName}>
          <Input
            {...PRIVATE}
            maxLength={120}
            value={draft.bankAccountName}
            onChange={(event) => set('bankAccountName')(event.target.value)}
          />
        </Field>
        <Field
          label={t('bankAccountNumber')}
          hint={keep(saved?.bankAccountNumber)}
          error={errors.bankAccountNumber}
        >
          <Input
            {...PRIVATE}
            inputMode="numeric"
            maxLength={22}
            value={draft.bankAccountNumber}
            onChange={(event) => set('bankAccountNumber')(event.target.value)}
            className="font-mono"
          />
        </Field>
        {draft.bankAccountNumber.trim() !== '' && (
          <Field label={t('bankAccountNumberConfirm')} error={errors.bankAccountNumberConfirm}>
            <Input
              {...PRIVATE}
              inputMode="numeric"
              maxLength={22}
              value={draft.bankAccountNumberConfirm}
              onChange={(event) => set('bankAccountNumberConfirm')(event.target.value)}
              className="font-mono"
            />
          </Field>
        )}
        <Field
          label={t('bankIfsc')}
          hint={ifscHint}
          error={errors.bankIfsc ?? (ifsc.kind === 'not_found' ? t('ifscNotFound') : undefined)}
        >
          <Input
            {...PRIVATE}
            maxLength={11}
            autoCapitalize="characters"
            value={draft.bankIfsc}
            onChange={(event) => set('bankIfsc')(event.target.value.toUpperCase())}
            className="font-mono"
          />
        </Field>
        <Field label={t('bankName')} error={errors.bankName}>
          <Input
            {...PRIVATE}
            maxLength={120}
            value={draft.bankName}
            onChange={(event) => set('bankName')(event.target.value)}
          />
        </Field>
      </div>
    </div>
  );
}
