import { useTranslations } from 'next-intl';
import { BrandLogo } from '@/features/shell/brand-logo';
import { NotFoundNote } from '@/features/shell/not-found-page';

/** Any address OneOhm does not have. */
export default function NotFound() {
  const t = useTranslations('states.notFound');
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 bg-canvas p-6">
      <BrandLogo alt={t('logo')} className="h-10" />
      <NotFoundNote />
    </main>
  );
}
