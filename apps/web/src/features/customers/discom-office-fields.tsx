'use client';

import type { Property } from '@oneohm/api-contracts';
import { Field, Select } from '@oneohm/design-system/web';
import { officeLabel } from '@oneohm/domain';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useDiscomOffices } from '@/features/discom/use-discom-offices';
import { api, expectStatus } from '@/lib/api/api-client';

export const NO_DISCOM = 'none';
export const NO_OFFICE = 'none';

/**
 * The site's DISCOM, then its office (catalog spec §2): only the chosen DISCOM's active
 * offices are offered, plus the one the site already has (shown "archived" if it is).
 * Changing the DISCOM clears the office. Values travel in hidden inputs.
 */
export function DiscomOfficeFields({
  initial,
  errors,
}: {
  readonly initial?: Property | undefined;
  readonly errors: (field: string) => string | undefined;
}) {
  const t = useTranslations('customers.property');
  const [discom, setDiscom] = useState(initial?.discomId ?? NO_DISCOM);
  const [office, setOffice] = useState(initial?.discomOfficeId ?? NO_OFFICE);
  const discoms = useQuery({
    queryKey: ['discoms'],
    queryFn: () => expectStatus(api.catalog.listDiscoms(), 200),
    staleTime: 5 * 60_000,
  });
  const offices = useDiscomOffices(discom === NO_DISCOM ? null : discom);
  const discomOptions = [
    { value: NO_DISCOM, label: t('discomUnknown') },
    ...(discoms.data ?? [])
      .filter((row) => row.active || row.id === initial?.discomId)
      .map((row) => ({ value: row.id, label: `${row.code} · ${row.name}` })),
  ];
  const kept = initial?.discomOffice;
  const keptShown = kept && discom === initial?.discomId && !kept.active ? [kept] : [];
  const officeOptions = [
    { value: NO_OFFICE, label: t('officeNone') },
    ...[...(offices.data ?? []), ...keptShown].map((row) => ({
      value: row.id,
      label: row.active ? officeLabel(row) : t('officeArchived', { office: officeLabel(row) }),
    })),
  ];
  const chooseDiscom = (next: string) => {
    setDiscom(next);
    if (next !== discom) setOffice(NO_OFFICE);
  };

  return (
    <>
      <input type="hidden" name="discomId" value={discom} />
      <input type="hidden" name="discomOfficeId" value={office} />
      <Field label={t('discom')} error={errors('discomId')}>
        <Select value={discom} onValueChange={chooseDiscom} options={discomOptions} />
      </Field>
      {discom !== NO_DISCOM && (offices.data?.length || keptShown.length) ? (
        <Field label={t('office')} hint={t('officeHint')} error={errors('discomOfficeId')}>
          <Select value={office} onValueChange={setOffice} options={officeOptions} />
        </Field>
      ) : null}
    </>
  );
}

/** The office from a form that holds `DiscomOfficeFields`; null when none or no DISCOM. */
export function readOffice(data: FormData): string | null {
  const discom = String(data.get('discomId') ?? '');
  const office = String(data.get('discomOfficeId') ?? '');
  return discom && discom !== NO_DISCOM && office && office !== NO_OFFICE ? office : null;
}
