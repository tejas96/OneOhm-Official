import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { KnowledgeHomeView } from '@/features/knowledge/home-view';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('knowledge');
  return { title: t('title') };
}

export default function KnowledgePage() {
  return (
    <Suspense>
      <KnowledgeHomeView />
    </Suspense>
  );
}
