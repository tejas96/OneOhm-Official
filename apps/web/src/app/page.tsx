import { redirect } from 'next/navigation';
import { ApiStarting } from '@/features/shell/api-starting';
import { checkSession } from '@/lib/api/server-session';

/** Owners land on the command centre; everyone else on their day. */
export default async function Home() {
  const session = await checkSession();
  if (session.kind === 'unreachable') return <ApiStarting />;
  if (session.kind === 'signed_out') redirect('/sign-in');
  const { user } = session;
  redirect(user.capabilities.includes('dashboard.view_business') ? '/command-center' : '/today');
}
