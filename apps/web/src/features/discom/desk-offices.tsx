'use client';

import { Select } from '@oneohm/design-system/web';
import { busiestDiscom } from '@oneohm/domain';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { ListSkeleton, LoadError } from '@/components/query-state';
import { useDiscoms } from '@/features/settings/use-settings';
import { OfficesSection } from './offices-section';

/**
 * The DISCOM offices on the desk, for Liaisoning (who keeps them but has no Settings):
 * the same list as Settings → DISCOMs → Offices, one DISCOM at a time.
 */
export function DeskOffices() {
  const t = useTranslations('discomSetup');
  const discoms = useDiscoms();
  const [picked, setPicked] = useState<string | null>(null);
  if (discoms.isPending) return <ListSkeleton label={t('offices.loading')} rows={3} />;
  if (discoms.isError) return <LoadError error={discoms.error} onRetry={() => discoms.refetch()} />;
  const usable = discoms.data.filter((discom) => discom.active);
  const chosen = usable.find((discom) => discom.id === picked) ?? busiestDiscom(usable);
  if (!chosen) return null;
  return (
    <div className="flex flex-col gap-6">
      <div className="max-w-md">
        <Select
          label={t('discom')}
          value={chosen.id}
          onValueChange={setPicked}
          options={usable.map((discom) => ({
            value: discom.id,
            label: `${discom.code} · ${discom.name}`,
          }))}
        />
      </div>
      <OfficesSection discom={chosen} />
    </div>
  );
}
