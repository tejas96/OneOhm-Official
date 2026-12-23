import 'server-only';
import type { CurrentUser } from '@oneohm/api-contracts';
import { cookies, headers } from 'next/headers';
import { SESSION_COOKIE } from './contract';
import { signInAgainPath } from './session-ended';

const API = process.env.API_INTERNAL_URL ?? 'http://127.0.0.1:4200';

/** The header the proxy sets with the page asked for, so sign-in can come back to it. */
export const PATH_HEADER = 'x-oneohm-path';

export type SessionCheck =
  | { readonly kind: 'user'; readonly user: CurrentUser }
  | { readonly kind: 'signed_out' }
  | { readonly kind: 'unreachable' };

/**
 * Who is signed in. A session the API refuses is "signed out"; an API that does not
 * answer (a deploy restarting it) is "unreachable", never a reason to sign anyone out
 * (QA F34).
 */
export async function checkSession(): Promise<SessionCheck> {
  const store = await cookies();
  const session = store.get(SESSION_COOKIE)?.value;
  if (!session) return { kind: 'signed_out' };
  try {
    const response = await fetch(`${API}/v1/auth/me`, {
      headers: { cookie: `${SESSION_COOKIE}=${session}` },
      cache: 'no-store',
    });
    if (response.ok) return { kind: 'user', user: (await response.json()) as CurrentUser };
    if (response.status === 401 || response.status === 403) return { kind: 'signed_out' };
    return { kind: 'unreachable' };
  } catch {
    return { kind: 'unreachable' };
  }
}

/** The signed-in person for a server-rendered page, or null when there is none to show. */
export async function currentUser(): Promise<CurrentUser | null> {
  const session = await checkSession();
  return session.kind === 'user' ? session.user : null;
}

/**
 * Sign-in for someone whose session the API refuses (someone with none is sent there by the
 * proxy): it says the session ended, and comes back to the page that was asked for.
 */
export async function signInPath(): Promise<string> {
  return signInAgainPath((await headers()).get(PATH_HEADER) ?? '/');
}
