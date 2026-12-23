'use client';

import type { Celebration } from '@oneohm/api-contracts';
import { Card } from '@oneohm/design-system/web';
import { useQuery } from '@tanstack/react-query';
import { Cake, PartyPopper } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { PersonAvatar } from '@/components/person-avatar';
import { api, expectStatus } from '@/lib/api/api-client';
import { useFormatter } from '@/lib/format/use-formatter';
import { useCurrentUser } from '@/providers/current-user';

/**
 * Birthdays and work anniversaries for the team (spec 2026-12-07): today's first, then the
 * next 7 days. Staff only; it stays out of the way when there is nothing or it cannot load.
 */
export function CelebrationsCard() {
  const t = useTranslations('today.celebrations');
  const format = useFormatter();
  const staff = useCurrentUser().kind === 'staff';
  const query = useQuery({
    queryKey: ['people', 'celebrations'],
    queryFn: () => expectStatus(api.people.listCelebrations(), 200),
    enabled: staff,
    staleTime: 60 * 60_000,
  });
  const items = query.data?.items ?? [];
  if (!staff || items.length === 0) return null;
  const today = items.filter((item) => item.daysAway === 0);
  const soon = items.filter((item) => item.daysAway > 0);
  const todayLine = (item: Celebration) =>
    item.kind === 'birthday'
      ? t('birthdayToday', { name: item.user.fullName })
      : t('anniversaryToday', { name: item.user.fullName, years: item.years ?? 1 });
  const soonLine = (item: Celebration) =>
    item.kind === 'birthday' ? t('birthday') : t('anniversary', { years: item.years ?? 1 });
  const day = (date: string) =>
    format.dateTime(new Date(`${date}T12:00:00`), {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });

  return (
    <Card aria-label={t('label')} className="flex flex-col gap-4 rounded-[28px] p-5">
      <p className="flex items-center gap-2.5 type-title-md text-ink">
        <PartyPopper aria-hidden className="size-5 text-accent" />
        {t('title')}
      </p>
      {today.length > 0 && (
        <ul className="flex flex-col gap-3">
          {today.map((item) => (
            <li key={`${item.kind}-${item.user.id}`} className="flex items-center gap-3">
              <PersonAvatar person={item.user} size="lg" />
              <p className="type-body font-medium text-ink">{todayLine(item)}</p>
            </li>
          ))}
        </ul>
      )}
      {soon.length > 0 && (
        <div className="flex flex-col gap-1">
          <p className="type-label text-ink-faint uppercase">{t('soon')}</p>
          <ul className="flex flex-col divide-y divide-hairline">
            {soon.map((item) => (
              <li
                key={`${item.kind}-${item.user.id}`}
                className="flex min-h-11 items-center gap-3 py-1.5"
              >
                <PersonAvatar person={item.user} />
                <span className="min-w-0 flex-1 truncate type-body-sm text-ink">
                  {item.user.fullName}
                  <span className="text-ink-muted"> · {soonLine(item)}</span>
                </span>
                <span className="flex shrink-0 items-center gap-1.5 type-body-sm text-ink-faint">
                  {item.kind === 'birthday' && <Cake aria-hidden className="size-3.5" />}
                  {day(item.date)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
