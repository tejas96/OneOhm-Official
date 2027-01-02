'use client';

import type { GuideDetail } from '@oneohm/api-contracts';
import { Button, Card, cn } from '@oneohm/design-system/web';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useAllowedNavigation } from '@/features/shell/use-navigation';
import { stepAnchor } from './guide-steps';
import { progressOf } from './progress';

/** Beside the steps: how far the person is, the screen it is about, and what to read next. */
export function GuideSide({ guide }: { readonly guide: GuideDetail }) {
  const t = useTranslations('knowledge.guide');
  return (
    <aside className="flex flex-col gap-3 lg:sticky lg:top-9">
      {guide.steps.length > 0 && <Progress guide={guide} />}
      <OpenScreen screen={guide.screen} />
      {guide.related.length > 0 && (
        <Card className="flex flex-col gap-1 p-2.5">
          <h2 className="px-2.5 pt-2 pb-1 type-overline text-ink-faint uppercase">
            {t('related')}
          </h2>
          {guide.related.map((other) => (
            <Link
              key={other.id}
              href={`/knowledge/guides/${other.id}`}
              className="rounded-md px-2.5 py-2 type-body break-words text-ink transition-colors hover:bg-sunken/70"
            >
              {other.title}
            </Link>
          ))}
        </Card>
      )}
    </aside>
  );
}

function Progress({ guide }: { readonly guide: GuideDetail }) {
  const t = useTranslations('knowledge.guide');
  const progress = progressOf(guide.steps, guide.doneStepIds);
  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="type-overline text-ink-faint uppercase">{t('progress')}</h2>
        <span className="font-mono text-[0.8125rem] text-ink-muted">
          {progress.done} / {progress.total}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={t('progress')}
        aria-valuenow={progress.percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2 overflow-hidden rounded-full bg-sunken"
      >
        <div
          className="h-full rounded-full bg-on-track-solid transition-[width] duration-(--duration-slow)"
          style={{ width: `${progress.percent}%` }}
        />
      </div>
      <ol className="flex flex-col max-lg:hidden">
        {guide.steps.map((step, index) => {
          const done = guide.doneStepIds.includes(step.id);
          return (
            <li key={step.id}>
              <a
                href={`#${stepAnchor(step.id)}`}
                className="-mx-1.5 flex items-center gap-2.5 rounded-md px-1.5 py-1.5 type-body-sm text-ink transition-colors hover:bg-sunken/70"
              >
                <span
                  aria-hidden
                  className={cn(
                    'size-2.5 shrink-0 rounded-full',
                    done ? 'bg-on-track-solid' : 'border-[1.5px] border-rule',
                  )}
                />
                <span className="min-w-0 truncate">
                  {step.title || t('untitledStep', { number: index + 1 })}
                </span>
                {done && <span className="sr-only">{t('done')}</span>}
              </a>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

/** "Open Quotations", only for a person who has that screen in their menu. */
function OpenScreen({ screen }: Pick<GuideDetail, 'screen'>) {
  const t = useTranslations('knowledge.guide');
  const nav = useTranslations('nav.items');
  const item = useAllowedNavigation()
    .flatMap((group) => group.items)
    .find((candidate) => candidate.key === screen && candidate.built);
  if (!item) return null;
  return (
    <Button asChild variant="primary" className="w-full">
      <Link href={item.href}>
        {t('openScreen', { screen: nav(item.key) })}
        <ArrowRight aria-hidden className="size-4" />
      </Link>
    </Button>
  );
}
