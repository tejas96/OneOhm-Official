import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { EditorView } from '@/features/knowledge/editor/editor-view';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('knowledge.editor');
  return { title: t('pageTitle') };
}

export default function NewGuidePage() {
  return (
    <Suspense>
      <EditorView id={null} />
    </Suspense>
  );
}
