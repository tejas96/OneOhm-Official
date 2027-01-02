'use client';

import type { GuideStatus } from '@oneohm/api-contracts';
import { Card } from '@oneohm/design-system/web';
import type { KnowledgeDepartment, KnowledgeScreen } from '@oneohm/domain';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { LoadMore } from '@/components/load-more';
import { ListSkeleton, LoadError } from '@/components/query-state';
import { GuideRow } from './rows';
import { useGuides } from './use-knowledge';

/** Guides in one card, a page at a time. Drafts open in the editor, others to read. */
export function GuideList({
  q,
  department,
  screen,
  status = 'published',
  onOpen,
  empty,
}: {
  readonly q?: string | undefined;
  readonly department?: KnowledgeDepartment | undefined;
  readonly screen?: KnowledgeScreen | undefined;
  readonly status?: GuideStatus;
  /** Read the guide right here; without it, a press goes to the guide's page. */
  readonly onOpen?: (id: string) => void;
  readonly empty: ReactNode;
}) {
  const t = useTranslations('knowledge');
  const list = useGuides({
    status,
    ...(q ? { q } : {}),
    ...(department ? { department } : {}),
    ...(screen ? { screen } : {}),
  });
  if (list.query.isPending) return <ListSkeleton label={t('loading')} rows={4} />;
  if (list.query.isError)
    return <LoadError error={list.query.error} onRetry={() => list.query.refetch()} />;
  if (list.items.length === 0) return empty;
  return (
    <div className="flex flex-col gap-4">
      <Card className="p-2">
        <ul>
          {list.items.map((guide) => (
            <li key={guide.id}>
              <GuideRow
                guide={guide}
                {...(onOpen ? { onOpen } : {})}
                {...(status === 'draft' ? { href: `/knowledge/guides/${guide.id}/edit` } : {})}
              />
            </li>
          ))}
        </ul>
      </Card>
      <LoadMore
        shown={list.items.length}
        total={list.total}
        hasMore={list.hasMore}
        loading={list.loadingMore}
        onMore={list.loadMore}
      />
    </div>
  );
}
