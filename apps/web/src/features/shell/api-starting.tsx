'use client';

import { Button, EmptyState } from '@oneohm/design-system/web';
import { LoaderCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect } from 'react';

const EVERY_MS = 4000;

/**
 * Shown while the API does not answer (a deploy restarting it, QA F34). The person stays
 * signed in and on the page they asked for; it opens by itself once the API is back.
 */
export function ApiStarting() {
  const t = useTranslations('states.apiStarting');
  const router = useRouter();
  useEffect(() => {
    const timer = window.setInterval(() => router.refresh(), EVERY_MS);
    return () => window.clearInterval(timer);
  }, [router]);
  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <EmptyState
        className="w-full max-w-md"
        icon={<LoaderCircle className="animate-spin" />}
        title={t('title')}
        description={t('body')}
        action={
          <Button variant="secondary" onClick={() => router.refresh()}>
            {t('retry')}
          </Button>
        }
      />
    </main>
  );
}
