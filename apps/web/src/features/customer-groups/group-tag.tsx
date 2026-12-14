'use client';

import type { CustomerGroupRef } from '@oneohm/api-contracts';
import { Badge } from '@oneohm/design-system/web';
import { UsersRound } from 'lucide-react';
import { useTranslations } from 'next-intl';

/** The customer's group as a small tag; nothing when they are in none. */
export function GroupTag({ group }: { readonly group: CustomerGroupRef | null | undefined }) {
  const t = useTranslations('customerGroups');
  if (!group) return null;
  const label = t('tag', { name: group.name });
  return (
    <Badge variant="accent" className="gap-1">
      <UsersRound aria-hidden className="size-3" />
      <span className="sr-only">{label}</span>
      <span aria-hidden title={label}>
        {group.name}
      </span>
    </Badge>
  );
}
