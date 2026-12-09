'use client';

import type { CustomerGroup } from '@oneohm/api-contracts';
import { Badge, Button, EmptyState, IconButton, useToast } from '@oneohm/design-system/web';
import { GitMerge, Pencil, Plus, UsersRound } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { ListSkeleton, LoadError } from '@/components/query-state';
import {
  useChangeCustomerGroup,
  useCustomerGroups,
} from '@/features/customer-groups/use-customer-groups';
import { describeError } from '@/lib/api/api-error';
import { type GroupDraft, GroupNameDialog } from './group-name-dialog';
import { MergeGroupDialog } from './merge-group-dialog';

/**
 * Customer groups (a housing society, a Gharkul scheme): rename, merge two that mean the
 * same, archive one no longer used. Archived groups stay on their customers.
 */
export function CustomerGroupsPanel() {
  const t = useTranslations('customerGroups.settings');
  const query = useCustomerGroups();
  const [draft, setDraft] = useState<GroupDraft | null>(null);
  const [merging, setMerging] = useState<CustomerGroup | null>(null);
  if (query.isPending) return <ListSkeleton label={t('loading')} rows={4} />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => query.refetch()} />;
  const groups = query.data;
  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <p className="max-w-2xl type-body text-ink-muted">{t('intro')}</p>
      <Button
        size="sm"
        leadingIcon={<Plus />}
        className="self-start"
        onClick={() => setDraft({ group: null })}
      >
        {t('add')}
      </Button>
      {groups.length === 0 ? (
        <EmptyState icon={<UsersRound />} title={t('empty')} description={t('emptyBody')} />
      ) : (
        <ul className="flex flex-col divide-y divide-hairline rounded-lg border border-hairline bg-raised">
          {groups.map((group) => (
            <GroupRow
              key={group.id}
              group={group}
              canMerge={groups.some((other) => other.active && other.id !== group.id)}
              onRename={() => setDraft({ group })}
              onMerge={() => setMerging(group)}
            />
          ))}
        </ul>
      )}
      <GroupNameDialog draft={draft} onClose={() => setDraft(null)} />
      <MergeGroupDialog group={merging} groups={groups} onClose={() => setMerging(null)} />
    </div>
  );
}

function GroupRow({
  group,
  canMerge,
  onRename,
  onMerge,
}: {
  readonly group: CustomerGroup;
  readonly canMerge: boolean;
  readonly onRename: () => void;
  readonly onMerge: () => void;
}) {
  const t = useTranslations('customerGroups.settings');
  const toast = useToast();
  const change = useChangeCustomerGroup();
  const setActive = (active: boolean) =>
    change.mutate(
      { kind: 'update', id: group.id, body: { active } },
      {
        onError: (error) =>
          toast({ tone: 'error', title: t('failed'), description: describeError(error) }),
      },
    );
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3 pr-2 pl-4">
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex flex-wrap items-center gap-2">
          <span className={group.active ? 'type-body text-ink' : 'type-body text-ink-muted'}>
            {group.name}
          </span>
          {!group.active && <Badge variant="soft">{t('archivedBadge')}</Badge>}
        </span>
        <span className="type-body-sm text-ink-faint">
          {t('customers', { count: group.customerCount })}
          {group.note ? ` · ${group.note}` : ''}
        </span>
      </div>
      <div className="flex items-center gap-1">
        <IconButton size="sm" label={t('rename', { name: group.name })} onClick={onRename}>
          <Pencil aria-hidden />
        </IconButton>
        {group.active && (
          <IconButton
            size="sm"
            label={t('merge', { name: group.name })}
            disabled={!canMerge}
            onClick={onMerge}
          >
            <GitMerge aria-hidden />
          </IconButton>
        )}
        <Button
          variant="quiet"
          size="sm"
          pending={change.isPending}
          onClick={() => setActive(!group.active)}
        >
          {group.active ? t('archive') : t('unarchive')}
        </Button>
      </div>
    </li>
  );
}
