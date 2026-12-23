import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { CustomerDetailView } from '@/features/customers/customer-detail-view';
import { recordId } from '@/lib/record-id';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('customers');
  return { title: t('detailTitle') };
}

export default async function CustomerPage({ params }: PageProps<'/customers/[id]'>) {
  const id = recordId((await params).id);
  return (
    <Suspense>
      <CustomerDetailView id={id} />
    </Suspense>
  );
}
