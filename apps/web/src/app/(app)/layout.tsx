import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { UnsavedGuard } from '@/components/unsaved-guard';
import { SessionEndedDialog } from '@/features/auth/session-ended-dialog';
import { TaskPanel } from '@/features/projects/task-panel/task-panel';
import { ApiStarting } from '@/features/shell/api-starting';
import { MobileTopBar } from '@/features/shell/mobile-top-bar';
import { Sidebar } from '@/features/shell/sidebar';
import { checkSession, signInPath } from '@/lib/api/server-session';
import { CurrentUserProvider } from '@/providers/current-user';

export default async function AppLayout({ children }: { readonly children: ReactNode }) {
  const session = await checkSession();
  if (session.kind === 'unreachable') return <ApiStarting />;
  if (session.kind === 'signed_out') redirect(await signInPath());
  const { user } = session;
  return (
    <CurrentUserProvider user={user}>
      <div className="oh-page-glow flex min-h-dvh">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <MobileTopBar />
          <main className="flex-1 px-4 py-6 sm:px-6 md:px-10 md:py-9">{children}</main>
        </div>
      </div>
      <TaskPanel />
      <SessionEndedDialog />
      <UnsavedGuard />
    </CurrentUserProvider>
  );
}
