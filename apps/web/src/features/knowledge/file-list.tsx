'use client';

import type { KnowledgeFilesQuery } from '@oneohm/api-contracts';
import { Card } from '@oneohm/design-system/web';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { ListSkeleton, LoadError } from '@/components/query-state';
import { FileRow } from './rows';
import { useKnowledgeFiles } from './use-knowledge';

/** Files in one card; a press opens the preview. */
export function FileList({
  filter,
  onOpen,
  openId,
  empty,
}: {
  readonly filter: KnowledgeFilesQuery;
  readonly onOpen: (id: string) => void;
  readonly openId?: string | null;
  readonly empty: ReactNode;
}) {
  const t = useTranslations('knowledge');
  const query = useKnowledgeFiles(filter);
  if (query.isPending) return <ListSkeleton label={t('loading')} rows={3} />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => query.refetch()} />;
  if (query.data.length === 0) return empty;
  return (
    <Card className="p-2">
      <ul>
        {query.data.map((file) => (
          <li key={file.id}>
            <FileRow file={file} onOpen={onOpen} current={file.id === openId} />
          </li>
        ))}
      </ul>
    </Card>
  );
}
