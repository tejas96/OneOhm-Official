'use client';

import type { SiteOfficeRef } from '@oneohm/api-contracts';
import { officeLabel } from '@oneohm/domain';
import { useTranslations } from 'next-intl';

/** A site's DISCOM office in one small line under the DISCOM name; "archived" when it is. */
export function OfficeName({ office }: { readonly office: SiteOfficeRef | null | undefined }) {
  const t = useTranslations('discomSetup.offices');
  if (!office) return null;
  const name = officeLabel(office);
  return (
    <span
      className="block truncate type-body-sm text-ink-muted"
      title={t('circleOf', { circle: office.circle })}
    >
      {office.active ? name : t('nameArchived', { name })}
    </span>
  );
}
