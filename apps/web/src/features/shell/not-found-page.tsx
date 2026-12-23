import { Button, EmptyState } from '@oneohm/design-system/web';
import { MapPinOff } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

/** An address with nothing behind it: says so and gives the way home. */
export function NotFoundNote() {
  const t = useTranslations('states.notFound');
  return (
    <EmptyState
      className="w-full max-w-md"
      icon={<MapPinOff />}
      title={t('title')}
      description={t('body')}
      action={
        <Button asChild variant="primary">
          <Link href="/">{t('home')}</Link>
        </Button>
      }
    />
  );
}
