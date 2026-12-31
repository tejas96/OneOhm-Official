import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { MarketingView } from '@/features/marketing/marketing-view';
import { SHOW_MARKETING } from '@/features/marketing/visibility';

export async function generateMetadata(): Promise<Metadata> {
  if (!SHOW_MARKETING) return {};
  const t = await getTranslations('marketing');
  return { title: t('title') };
}

export default function MarketingPage() {
  if (!SHOW_MARKETING) redirect('/today');
  return (
    <Suspense>
      <MarketingView />
    </Suspense>
  );
}
