'use client';

import type { PersonIdentity } from '@oneohm/api-contracts';
import { Button, useToast } from '@oneohm/design-system/web';
import { Eye, PencilLine } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type KeyboardEvent, useState } from 'react';
import { FormError } from '@/components/form-error';
import { LoadError } from '@/components/query-state';
import { useFormatter } from '@/lib/format/use-formatter';
import { useApiForm } from '@/lib/forms/use-api-form';
import { useFoundChecks } from '@/lib/forms/use-found-checks';
import { identityBodyFrom, identityDraftFrom, identityDraftProblems } from './identity-draft';
import { IdentityFields } from './identity-fields';
import { problemMessages } from './profile-draft';
import { ProfileSection } from './profile-section';
import { usePersonIdentity } from './use-identity';

const SHOWN = [
  'aadhaar',
  'pan',
  'gstin',
  'bankAccountName',
  'bankAccountNumber',
  'bankIfsc',
  'bankName',
] as const;

/**
 * Aadhaar, PAN, GSTIN and the salary bank, for people.identity holders only (the caller
 * checks). Masked until Show; saved with its own button, apart from the rest of the sheet.
 */
export function IdentitySection({ personId }: { readonly personId: string }) {
  const t = useTranslations('team.profile.identity');
  const tProfile = useTranslations('team.profile');
  const format = useFormatter();
  const toast = useToast();
  const identity = usePersonIdentity(personId);
  const form = useApiForm();
  const reveal = useApiForm();
  const [draft, setDraft] = useState<ReturnType<typeof identityDraftFrom> | null>(null);
  const [problems, setProblems] = useFoundChecks();
  const shown = identity.shown;

  const startEdit = () => {
    form.reset();
    setProblems({});
    setDraft(identityDraftFrom(identity.masked.data ?? null));
  };

  const save = async () => {
    if (!draft) return;
    const found = identityDraftProblems(draft);
    setProblems(found);
    if (Object.keys(found).length > 0) return;
    await form.run(
      () => identity.save(identityBodyFrom(draft)),
      () => {
        toast({ title: t('saved'), tone: 'success' });
        setDraft(null);
      },
    );
  };

  // Enter in a box saves this part only, never the whole person form around it.
  const onKeyDown = (event: KeyboardEvent<HTMLFieldSetElement>) => {
    if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
      event.preventDefault();
      void save();
    }
  };

  const errors = { ...problemMessages(problems, tProfile), ...form.fieldErrors };

  return (
    <ProfileSection title={t('title')} hint={t('hint')} reveal={Object.keys(errors).length > 0}>
      {identity.masked.isPending ? (
        <p className="type-body-sm text-ink-faint">{t('loading')}</p>
      ) : identity.masked.isError ? (
        <LoadError error={identity.masked.error} onRetry={() => identity.masked.refetch()} />
      ) : draft ? (
        <fieldset onKeyDown={onKeyDown} className="flex flex-col gap-4">
          <legend className="sr-only">{t('title')}</legend>
          <IdentityFields
            draft={draft}
            onChange={setDraft}
            errors={errors}
            saved={identity.masked.data}
          />
          <FormError message={form.error} />
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" size="sm" pending={form.pending} onClick={save}>
              {t('save')}
            </Button>
            <Button variant="quiet" size="sm" onClick={() => setDraft(null)}>
              {t('cancel')}
            </Button>
          </div>
        </fieldset>
      ) : (
        <IdentityView
          shown={shown}
          revealed={identity.revealed}
          updated={
            shown?.updatedAt && shown.updatedBy
              ? t('updated', {
                  date: format.dateTime(new Date(shown.updatedAt), {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  }),
                  name: shown.updatedBy.fullName,
                })
              : null
          }
          revealError={reveal.error}
          revealPending={reveal.pending}
          onReveal={() => reveal.run(identity.reveal)}
          onEdit={startEdit}
        />
      )}
    </ProfileSection>
  );
}

function IdentityView({
  shown,
  revealed,
  updated,
  revealError,
  revealPending,
  onReveal,
  onEdit,
}: {
  readonly shown: PersonIdentity | null;
  readonly revealed: boolean;
  readonly updated: string | null;
  readonly revealError: string | null;
  readonly revealPending: boolean;
  readonly onReveal: () => void;
  readonly onEdit: () => void;
}) {
  const t = useTranslations('team.profile.identity');
  const hasNumbers = Boolean(shown?.aadhaar || shown?.pan || shown?.bankAccountNumber);
  return (
    <div className="flex flex-col gap-4">
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {SHOWN.map((key) => (
          <div key={key} className="flex flex-col gap-0.5">
            <dt className="type-label text-ink-faint">{t(key)}</dt>
            <dd className="font-mono type-body text-ink">
              {shown?.[key] ?? <span className="font-sans text-ink-faint">{t('notSet')}</span>}
            </dd>
          </div>
        ))}
      </dl>
      {updated && <p className="type-body-sm text-ink-faint">{updated}</p>}
      {revealed && (
        <p role="status" className="type-body-sm text-at-risk">
          {t('shown')}
        </p>
      )}
      <FormError message={revealError} />
      <div className="flex flex-wrap gap-2">
        {hasNumbers && !revealed && (
          <Button
            variant="secondary"
            size="sm"
            leadingIcon={<Eye />}
            pending={revealPending}
            onClick={onReveal}
          >
            {t('show')}
          </Button>
        )}
        <Button variant="secondary" size="sm" leadingIcon={<PencilLine />} onClick={onEdit}>
          {t('edit')}
        </Button>
      </div>
    </div>
  );
}
