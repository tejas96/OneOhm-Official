'use client';

import type { RateCardSettings } from '@oneohm/api-contracts';
import { Button, Field, Sheet } from '@oneohm/design-system/web';
import { isBuiltInStructureType, type StructureType } from '@oneohm/domain';
import { useTranslations } from 'next-intl';
import { type FormEvent, useEffect, useId, useState } from 'react';
import { FormError } from '@/components/form-error';
import { useLeaveGuard } from '@/components/leave-guard';
import { hasUnsaved } from '@/lib/forms/unsaved';
import { CrewEditor, EquipmentEditor } from './crew-editors';
import { DecimalInput } from './decimal-input';
import { RoutesEditor } from './site-editors';
import { Part, type Site, SiteTypeStructure } from './site-type-structure';
import { useKindName } from './structure-kind-add';
import { useCardSaver } from './use-card-saver';

/**
 * One kind of site: its structure and parts, cable routes, crew and equipment. `settings`
 * is the card as it was when the sheet opened.
 */
export function SiteTypeSheet({
  settings,
  type,
  onClose,
}: {
  readonly settings: RateCardSettings;
  readonly type: StructureType | null;
  readonly onClose: () => void;
}) {
  const t = useTranslations('costing.sites.sheet');
  const nameOf = useKindName();
  const commonT = useTranslations('costing.common');
  const formId = useId();
  const card = settings.rates;
  const { save, form, sheetError, dialog } = useCardSaver();
  const [draft, setDraft] = useState<Site | null>(null);
  const { reset } = form;

  useEffect(() => {
    setDraft(type ? (settings.rates.sites[type] ?? null) : null);
    reset();
  }, [type, settings, reset]);

  const set = <K extends keyof Site>(key: K, value: Site[K]) =>
    setDraft((current) => (current ? { ...current, [key]: value } : current));
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!type || !draft) return;
    // A built-in kind left unnamed keeps its own words.
    const name = draft.name?.trim() || (isBuiltInStructureType(type) ? undefined : '');
    const { name: _name, ...rest } = draft;
    const site = name === undefined ? rest : { ...rest, name };
    if (await save({ ...card, sites: { ...card.sites, [type]: site } }, settings)) onClose();
  };
  const saved = type ? card.sites[type] : undefined;
  const dirty = Boolean(draft && saved && hasUnsaved(draft, saved));
  const { requestClose, guard } = useLeaveGuard({
    dirty,
    busy: form.pending,
    open: type !== null,
    onClose,
  });
  // Archiving saves only the flag; quotations that have the kind keep it.
  const toggleArchived = async () => {
    if (!type || !saved) return;
    const site = { ...saved, archived: !saved.archived };
    if (await save({ ...card, sites: { ...card.sites, [type]: site } }, settings)) onClose();
  };
  const rates = card.rateLines;
  const fieldErrors = Object.values(form.fieldErrors);
  const crewOnly = draft?.crew.length === 0 ? t('crewUnused') : undefined;

  return (
    <Sheet
      open={type !== null}
      onOpenChange={(next) => !next && requestClose()}
      title={type ? nameOf(type, saved) : ''}
      description={saved?.archived ? t('archivedNote') : t('description')}
      width="lg"
      footer={
        <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
          <FormError message={sheetError} />
          <Button
            variant="quiet"
            type="button"
            onClick={toggleArchived}
            disabled={form.pending || dirty}
          >
            {saved?.archived ? t('unarchive') : t('archive')}
          </Button>
          <Button
            variant="primary"
            type="submit"
            form={formId}
            pending={form.pending}
            className="sm:ml-auto"
          >
            {commonT('save')}
          </Button>
        </div>
      }
    >
      {draft && (
        <form
          id={formId}
          onSubmit={submit}
          noValidate
          className="flex flex-col gap-8 px-5 py-6 sm:px-6"
        >
          {fieldErrors.length > 0 && (
            <ul className="rounded-lg bg-blocked-tint px-4 py-3 type-body-sm text-blocked">
              {[...new Set(fieldErrors)].map((message) => (
                <li key={message}>{message}</li>
              ))}
            </ul>
          )}
          <SiteTypeStructure
            type={type}
            site={draft}
            rates={rates}
            fromCost={card.pricing.mode === 'margin'}
            set={set}
          />
          <Part title={t('routes')} hint={t('routesHint')}>
            <RoutesEditor
              routes={draft.routes}
              rates={rates}
              onChange={(routes) => set('routes', routes)}
            />
          </Part>
          <Part title={t('crew')} hint={t('crewHint')}>
            <CrewEditor crew={draft.crew} rates={rates} onChange={(crew) => set('crew', crew)} />
            <div className="grid grid-cols-2 gap-4">
              <Field label={t('kwPerDay')} hint={crewOnly ?? t('kwPerDayHint')}>
                <DecimalInput
                  suffix="kW"
                  value={draft.kwPerDay}
                  onValueChange={(value) => set('kwPerDay', value ?? 0)}
                />
              </Field>
              <Field label={t('minDays')} hint={crewOnly}>
                <DecimalInput
                  value={draft.minDays}
                  onValueChange={(value) => set('minDays', value ?? 0)}
                />
              </Field>
            </div>
          </Part>
          <Part title={t('equipment')} hint={t('equipmentHint')}>
            <EquipmentEditor
              equipment={draft.equipment}
              rates={rates}
              onChange={(equipment) => set('equipment', equipment)}
            />
          </Part>
        </form>
      )}
      {dialog}
      {guard}
    </Sheet>
  );
}
