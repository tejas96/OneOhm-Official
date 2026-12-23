import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { LeadDetailView } from '@/features/leads/lead-detail-view';
import { recordId } from '@/lib/record-id';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('leads');
  return { title: t('detailTitle') };
}

export default async function LeadPage({ params }: PageProps<'/leads/[id]'>) {
  const id = recordId((await params).id);
  return <LeadDetailView id={id} />;
}
