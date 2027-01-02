'use client';

import type { KnowledgeDepartment } from '@oneohm/domain';
import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

/** Where the person is: the centre, then the department. */
export function Crumbs({
  department,
}: {
  readonly department?: KnowledgeDepartment | null | undefined;
}) {
  const t = useTranslations('knowledge');
  return (
    <nav aria-label={t('title')} className="flex flex-wrap items-center gap-1.5 type-body-sm">
      <Link href="/knowledge" className="text-accent hover:underline">
        {t('title')}
      </Link>
      {department && (
        <>
          <ChevronRight aria-hidden className="size-3.5 text-ink-faint" />
          <Link href={`/knowledge/${department}`} className="text-accent hover:underline">
            {t(`departments.${department}.name`)}
          </Link>
        </>
      )}
    </nav>
  );
}
