import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { EditorView } from '@/features/knowledge/editor/editor-view';
import { recordId } from '@/lib/record-id';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('knowledge.editor');
  return { title: t('pageTitle') };
}

export default async function EditGuidePage({
  params,
}: {
  readonly params: Promise<{ readonly id: string }>;
}) {
  const id = recordId((await params).id);
  return (
    <Suspense>
      <EditorView key={id} id={id} />
    </Suspense>
  );
}
