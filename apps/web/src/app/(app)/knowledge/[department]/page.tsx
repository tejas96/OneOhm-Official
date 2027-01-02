import { isKnowledgeDepartment } from '@oneohm/domain';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { DepartmentView } from '@/features/knowledge/department-view';

interface Props {
  readonly params: Promise<{ readonly department: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { department } = await params;
  const t = await getTranslations('knowledge');
  return {
    title: isKnowledgeDepartment(department) ? t(`departments.${department}.name`) : t('title'),
  };
}

export default async function KnowledgeDepartmentPage({ params }: Props) {
  const { department } = await params;
  if (!isKnowledgeDepartment(department)) notFound();
  return (
    <Suspense>
      <DepartmentView department={department} />
    </Suspense>
  );
}
