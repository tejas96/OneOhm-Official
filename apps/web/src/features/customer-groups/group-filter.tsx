'use client';

import { Select } from '@oneohm/design-system/web';
import { useTranslations } from 'next-intl';
import { useCustomerGroups } from './use-customer-groups';

const ALL = 'all';

/** "Group" filter for the Customers and Leads lists; hidden until there is a group. */
export function GroupFilter({
  value,
  onChange,
  className,
}: {
  readonly value: string | undefined;
  readonly onChange: (groupId: string | undefined) => void;
  readonly className?: string;
}) {
  const t = useTranslations('customerGroups');
  const groups = useCustomerGroups();
  if (!groups.data?.length) return null;
  const options = [
    { value: ALL, label: t('filter.all') },
    ...groups.data.map((group) => ({
      value: group.id,
      label: group.active ? group.name : t('picker.archived', { name: group.name }),
    })),
  ];
  return (
    <Select
      label={t('filter.label')}
      value={value ?? ALL}
      onValueChange={(next) => onChange(next === ALL ? undefined : next)}
      options={options}
      {...(className ? { className } : {})}
    />
  );
}
