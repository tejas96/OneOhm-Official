'use client';

import { Button, Card, EmptyState } from '@oneohm/design-system/web';
import { Check, Inbox, PencilLine } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ListSkeleton, LoadError } from '@/components/query-state';
import { useShortDay } from './rows';
import { useCloseRequest, useGuideRequests } from './use-knowledge';

/** What people asked for and could not find; "Done" closes a request. */
export function RequestsList() {
  const t = useTranslations('knowledge');
  const day = useShortDay();
  const query = useGuideRequests(true);
  const close = useCloseRequest();
  if (query.isPending) return <ListSkeleton label={t('loading')} rows={3} />;
  if (query.isError) return <LoadError error={query.error} onRetry={() => query.refetch()} />;
  if (query.data.length === 0)
    return (
      <EmptyState
        icon={<Inbox />}
        title={t('requests.empty')}
        description={t('requests.emptyBody')}
      />
    );
  return (
    <Card>
      <ul className="divide-y divide-hairline">
        {query.data.map((request) => (
          <li key={request.id} className="flex flex-wrap items-start gap-x-3 gap-y-2 px-5 py-4">
            <div className="flex min-w-0 flex-1 basis-60 flex-col gap-1">
              <p className="type-body break-words whitespace-pre-line text-ink">{request.text}</p>
              <p className="type-body-sm text-ink-faint">
                {t('requests.askedBy', {
                  name: request.askedByName ?? t('requests.someone'),
                  date: day(request.createdAt),
                })}
              </p>
            </div>
            <Button asChild size="sm" variant="quiet">
              <Link
                href={`/knowledge/guides/new?title=${encodeURIComponent(request.text.slice(0, 120))}`}
              >
                <PencilLine aria-hidden className="size-4" />
                {t('requests.write')}
              </Link>
            </Button>
            <Button
              size="sm"
              leadingIcon={<Check aria-hidden />}
              pending={close.isPending && close.variables === request.id}
              onClick={() => close.mutate(request.id)}
            >
              {t('requests.done')}
            </Button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
