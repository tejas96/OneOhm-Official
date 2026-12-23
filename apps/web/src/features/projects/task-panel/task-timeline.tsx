'use client';

import { Button, cn } from '@oneohm/design-system/web';
import { useQuery } from '@tanstack/react-query';
import { useNow, useTranslations } from 'next-intl';
import { useState } from 'react';
import { api, expectStatus } from '@/lib/api/api-client';
import { useFormatter } from '@/lib/format/use-formatter';

const SHOWN = 10;

/**
 * This task's own history, newest first (QA F46). The project's other lines (payments,
 * invoices, changes) show only when asked for, with this task's lines marked.
 */
export function TaskTimeline({ taskId }: { readonly taskId: string }) {
  const t = useTranslations('projects.panel');
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });
  const [whole, setWhole] = useState(false);
  const query = useQuery({
    queryKey: ['tasks', 'activity', taskId],
    queryFn: () => expectStatus(api.tasks.taskActivity({ params: { id: taskId } }), 200),
  });

  if (query.isPending) return <p className="type-body-sm text-ink-faint">{t('loading')}</p>;
  if (query.isError) return <p className="type-body-sm text-overdue">{t('timelineError')}</p>;
  const own = query.data.filter((entry) => entry.taskId === taskId);
  const entries = (whole ? query.data : own).slice(0, SHOWN);
  const more = query.data.length > own.length;
  const toggle = more && (
    <Button variant="quiet" size="sm" className="self-start" onClick={() => setWhole(!whole)}>
      {whole ? t('timelineTaskOnly') : t('timelineWhole')}
    </Button>
  );
  if (entries.length === 0)
    return (
      <div className="flex flex-col gap-2">
        <p className="type-body-sm text-ink-faint">{t('timelineEmpty')}</p>
        {toggle}
      </div>
    );

  return (
    <div className="flex flex-col gap-3">
      <ol className="flex flex-col gap-3">
        {entries.map((entry) => {
          const mine = entry.taskId === taskId;
          return (
            <li key={entry.id} className="flex gap-3">
              <span
                aria-hidden
                className={cn(
                  'mt-2 size-1.5 shrink-0 rounded-full',
                  mine ? 'bg-accent' : 'bg-rule',
                )}
              />
              <div className="flex min-w-0 flex-col">
                <p
                  className={cn(
                    'type-body [overflow-wrap:anywhere]',
                    mine ? 'text-ink' : 'text-ink-muted',
                  )}
                >
                  {entry.message}
                </p>
                <p className="type-label text-ink-faint">
                  {[entry.user?.fullName, format.relativeTime(new Date(entry.createdAt), now)]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
      {toggle}
    </div>
  );
}
