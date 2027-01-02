'use client';

import type { GuideCard, KnowledgeHome, KnowledgeRecent } from '@oneohm/api-contracts';
import { Badge, Card, cn } from '@oneohm/design-system/web';
import { departmentsOfRoles } from '@oneohm/domain';
import { Pin, Video } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { type ReactNode, useId } from 'react';
import { useCurrentUser } from '@/providers/current-user';
import { DEPARTMENT_LOOK } from './department-look';
import { FileTag, useGuideMeta, useShortDay } from './rows';

const TILE =
  'rounded-xl border border-hairline bg-raised transition-[box-shadow,transform] duration-(--duration-fast) hover:-translate-y-px hover:shadow-e2';

export function Section({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="type-overline text-ink-faint uppercase">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** Pinned guides of the person's own department, then of Using OneOhm. */
export function StartHere({ guides }: { readonly guides: readonly GuideCard[] }) {
  const t = useTranslations('knowledge');
  const meta = useGuideMeta();
  const [own] = departmentsOfRoles(useCurrentUser().roles.map((role) => role.key));
  if (guides.length === 0) return null;
  const title = own
    ? t('home.startHereFor', { department: t(`departments.${own}.name`) })
    : t('home.startHere');
  return (
    <Section title={title}>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {guides.map((guide) => (
          <li key={guide.id} className="flex">
            <Link
              href={`/knowledge/guides/${guide.id}`}
              className={cn(TILE, 'flex w-full flex-col gap-3 p-5')}
            >
              <span className="flex items-center justify-between gap-2">
                {guide.department && (
                  <Badge variant="accent">{t(`departments.${guide.department}.name`)}</Badge>
                )}
                {guide.hasVideo ? (
                  <Video aria-hidden className="size-4 text-ink-faint" />
                ) : (
                  <Pin aria-hidden className="size-4 text-ink-faint" />
                )}
              </span>
              <span className="type-title-md text-pretty text-ink">{guide.title}</span>
              <span className="mt-auto type-body-sm text-ink-faint">{meta(guide)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}

export function Departments({
  departments,
}: {
  readonly departments: KnowledgeHome['departments'];
}) {
  const t = useTranslations('knowledge');
  return (
    <Section title={t('home.departments')}>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {departments.map(({ key, guides, files, videos }) => {
          const look = DEPARTMENT_LOOK[key];
          const counts = [
            t('counts.guides', { count: guides }),
            files > 0 && t('counts.files', { count: files }),
            videos > 0 && t('counts.videos', { count: videos }),
          ];
          return (
            <li key={key} className="flex">
              <Link href={`/knowledge/${key}`} className={cn(TILE, 'flex w-full gap-3.5 p-4')}>
                <span
                  className={cn(
                    'flex size-11 shrink-0 items-center justify-center rounded-full',
                    look.tint,
                  )}
                >
                  <look.icon aria-hidden className="size-[1.125rem]" />
                </span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="type-title-md text-ink">{t(`departments.${key}.name`)}</span>
                  <span className="type-body-sm text-ink-faint">
                    {t(`departments.${key}.about`)}
                  </span>
                  <span className="mt-1.5 type-label text-ink-muted">
                    {counts.filter(Boolean).join(' · ')}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

const LINE =
  'flex w-full items-center gap-3 rounded-lg px-2.5 py-2.5 text-left type-body text-ink transition-colors hover:bg-sunken/70';

function ListCard({ title, children }: { readonly title: string; readonly children: ReactNode }) {
  const id = useId();
  return (
    <Card aria-labelledby={id} className="flex flex-col gap-1 p-4">
      <h2 id={id} className="px-2.5 pt-1 pb-2 type-overline text-ink-faint uppercase">
        {title}
      </h2>
      {children}
    </Card>
  );
}

export function MostRead({ guides }: { readonly guides: readonly GuideCard[] }) {
  const t = useTranslations('knowledge');
  return (
    <ListCard title={t('home.popular')}>
      {guides.length === 0 && (
        <p className="px-2.5 pb-2 type-body-sm text-ink-muted">{t('home.noPopular')}</p>
      )}
      <ol>
        {guides.map((guide, index) => (
          <li key={guide.id}>
            <Link href={`/knowledge/guides/${guide.id}`} className={LINE}>
              <span className="w-4 shrink-0 font-mono text-[0.8125rem] text-ink-faint">
                {index + 1}
              </span>
              <span className="min-w-0 flex-1 text-pretty">{guide.title}</span>
              <span className="shrink-0 type-body-sm text-ink-faint tabular-nums">
                {t('counts.reads', { count: guide.reads })}
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </ListCard>
  );
}

export function RecentlyAdded({
  items,
  onFile,
}: {
  readonly items: readonly KnowledgeRecent[];
  readonly onFile: (id: string) => void;
}) {
  const t = useTranslations('knowledge');
  const day = useShortDay();
  if (items.length === 0) return null;
  return (
    <ListCard title={t('home.recent')}>
      <ul>
        {items.map((item) => {
          const content = (
            <>
              {item.contentType ? (
                <FileTag contentType={item.contentType} />
              ) : (
                <span className="inline-flex h-6 min-w-11 shrink-0 items-center justify-center rounded-sm bg-accent-soft px-1.5 font-mono text-[0.625rem] font-medium text-on-accent-soft">
                  {t('file.kinds.guide')}
                </span>
              )}
              <span className="min-w-0 flex-1 text-pretty break-words">{item.title}</span>
              <time dateTime={item.addedAt} className="shrink-0 type-body-sm text-ink-faint">
                {day(item.addedAt)}
              </time>
            </>
          );
          return (
            <li key={item.id}>
              {item.kind === 'guide' ? (
                <Link href={`/knowledge/guides/${item.id}`} className={LINE}>
                  {content}
                </Link>
              ) : (
                <button
                  type="button"
                  aria-haspopup="dialog"
                  onClick={() => onFile(item.id)}
                  className={LINE}
                >
                  {content}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </ListCard>
  );
}
