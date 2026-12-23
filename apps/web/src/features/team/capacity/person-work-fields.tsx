'use client';

import { Button, Field, Input, Select, useToast } from '@oneohm/design-system/web';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { api, expectStatus } from '@/lib/api/api-client';
import { parseBase, type WorkDraft } from './work-draft';

/**
 * One person's workload limit (PRD 3.12) and whether location is asked for at their
 * check-ins (PRD 4.3), over their roles and the company setting.
 */
export function PersonWorkFields({
  draft,
  onChange,
  companyLimit,
  errors,
  personId,
}: {
  readonly draft: WorkDraft;
  readonly onChange: (next: WorkDraft) => void;
  readonly companyLimit: number | null;
  readonly errors: Readonly<Record<string, string>>;
  readonly personId: string | null;
}) {
  const t = useTranslations('team.editSheet.work');
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  const typedBase = parseBase(draft.base);
  const suggest = async () => {
    if (!personId) return;
    setAsking(true);
    try {
      const { suggestion } = await expectStatus(
        api.people.getBaseSuggestion({ params: { id: personId } }),
        200,
      );
      if (suggestion)
        onChange({
          ...draft,
          base: `${suggestion.latitude}, ${suggestion.longitude}`,
        });
      else toast({ title: t('suggestNone'), tone: 'info' });
    } catch {
      toast({ title: t('suggestFailed'), tone: 'error' });
    } finally {
      setAsking(false);
    }
  };
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <Field
        label={t('limit')}
        hint={companyLimit ? t('limitHint', { count: companyLimit }) : t('limitHintNone')}
        error={errors.openTaskLimit}
      >
        <Input
          inputMode="numeric"
          value={draft.limit}
          placeholder={companyLimit ? String(companyLimit) : t('noLimit')}
          onChange={(event) =>
            onChange({ ...draft, limit: event.target.value.replace(/[^0-9]/g, '').slice(0, 3) })
          }
        />
      </Field>
      <Field label={t('tracking')} hint={t('trackingHint')} error={errors.tracking}>
        <Select
          value={draft.tracking}
          onValueChange={(tracking) => onChange({ ...draft, tracking })}
          options={[
            { value: 'follow', label: t('follow') },
            { value: 'on', label: t('on') },
            { value: 'off', label: t('off') },
          ]}
        />
      </Field>
      <Field
        label={t('base')}
        hint={t('baseHint')}
        error={typedBase === 'invalid' ? t('baseInvalid') : errors.base}
      >
        <div className="flex flex-col gap-2">
          <Input
            value={draft.base}
            placeholder={t('basePlaceholder')}
            onChange={(event) => onChange({ ...draft, base: event.target.value })}
          />
          <Button variant="quiet" size="sm" pending={asking} onClick={suggest}>
            {t('suggest')}
          </Button>
        </div>
      </Field>
      <Field label={t('baseLabel')} hint={t('baseLabelHint')}>
        <Input
          value={draft.baseLabel}
          maxLength={120}
          onChange={(event) => onChange({ ...draft, baseLabel: event.target.value })}
        />
      </Field>
    </div>
  );
}
