import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { AuthShell } from '@/features/auth/auth-shell';
import { SignInForm } from '@/features/auth/sign-in-form';
import { currentUser } from '@/lib/api/server-session';
import { afterSignIn } from '@/lib/api/session-ended';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('signIn');
  return { title: t('pageTitle') };
}

/** Someone still signed in has nothing to do here: the app opens. */
export default async function SignInPage({
  searchParams,
}: {
  readonly searchParams: Promise<{ readonly next?: string | string[] }>;
}) {
  const { next } = await searchParams;
  if (await currentUser()) redirect(afterSignIn(typeof next === 'string' ? next : null));
  const t = await getTranslations('signIn');
  return (
    <AuthShell footer={t('help')}>
      <Suspense>
        <SignInForm />
      </Suspense>
    </AuthShell>
  );
}
