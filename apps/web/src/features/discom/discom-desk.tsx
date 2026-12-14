'use client';

import type { DiscomDesk, DiscomDeskItem } from '@oneohm/api-contracts';
import { EmptyState, Select } from '@oneohm/design-system/web';
import { officeLabel } from '@oneohm/domain';
import { CircleCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { DeskRow } from './desk-row';
import { FollowUpDialog } from './follow-up-dialog';

const ALL = 'all';
const NONE = 'none';

/** The offices the waiting work's sites name, for the filter; "no office" when some have none. */
function officeOptions(desk: DiscomDesk, labels: { readonly all: string; readonly none: string }) {
  const items = desk.groups.flatMap((group) => group.waiting);
  const named = new Map<string, string>();
  for (const item of items) {
    const office = item.siteOffice;
    if (office) named.set(office.id, `${officeLabel(office)} · ${office.circle}`);
  }
  return [
    { value: ALL, label: labels.all },
    ...[...named.entries()]
      .sort((left, right) => left[1].localeCompare(right[1]))
      .map(([value, label]) => ({ value, label })),
    ...(items.some((item) => !item.siteOffice) ? [{ value: NONE, label: labels.none }] : []),
  ];
}

const matches = (item: DiscomDeskItem, office: string) =>
  office === ALL || (office === NONE ? !item.siteOffice : item.siteOffice?.id === office);

/** Waiting work per DISCOM, oldest first, with how long it has waited against the norm. */
export function DiscomDeskGroups({ desk }: { readonly desk: DiscomDesk }) {
  const t = useTranslations('discom.desk');
  const [editing, setEditing] = useState<DiscomDeskItem | null>(null);
  const [office, setOffice] = useState(ALL);
  const options = officeOptions(desk, { all: t('officeAll'), none: t('officeNone') });
  const groups = desk.groups
    .map((group) => ({ ...group, waiting: group.waiting.filter((item) => matches(item, office)) }))
    .filter((group) => group.waiting.length > 0);
  return (
    <div className="flex flex-col gap-8">
      {options.length > 2 && (
        <div className="max-w-sm">
          <Select
            label={t('officeFilter')}
            value={office}
            onValueChange={setOffice}
            options={options}
          />
        </div>
      )}
      {groups.length === 0 && (
        <EmptyState icon={<CircleCheck />} title={t('emptyTitle')} description={t('emptyBody')} />
      )}
      {groups.map((group) => (
        <section key={group.discom?.id ?? 'none'} className="flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-hairline pb-2">
            <h2 className="type-title-lg text-ink [font-family:var(--font-display)]">
              {group.discom ? `${group.discom.code} · ${group.discom.name}` : t('noDiscom')}
            </h2>
            <p className="type-body-sm text-ink-muted">
              {group.averageWaitDays === null
                ? t('noAverage')
                : t('average', { days: group.averageWaitDays, expected: group.expectedDays })}
            </p>
          </div>
          <ul className="flex flex-col divide-y divide-hairline">
            {group.waiting.map((item, index) => (
              <DeskRow
                key={item.id}
                item={item}
                index={index}
                onFollowUp={() => setEditing(item)}
              />
            ))}
          </ul>
        </section>
      ))}
      {editing && <FollowUpDialog item={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
