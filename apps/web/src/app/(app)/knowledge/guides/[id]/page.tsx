import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { GuideView } from '@/features/knowledge/guide-view';
import { recordId } from '@/lib/record-id';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('knowledge.guide');
  return { title: t('pageTitle') };
}

export default async function GuidePage({
  params,
}: {
  readonly params: Promise<{ readonly id: string }>;
}) {
  const id = recordId((await params).id);
  return (
    <Suspense>
      <GuideView key={id} id={id} />
    </Suspense>
  );
}
