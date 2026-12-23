import type { ApiError } from './api-error';

type Listener = () => void;
const listeners = new Set<Listener>();

/** Called when the API says the sign-in is over. Returns how to stop listening. */
export function onSessionEnded(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const HERE = 'https://this.site';
/**
 * Only a path on this site: "//host" and "/\\host" would leave OneOhm. The browser's own reader
 * decides, as it also drops a tab or a new line in between.
 */
const onThisSite = (path: string): boolean =>
  path.startsWith('/') && URL.canParse(path, HERE) && new URL(path, HERE).origin === HERE;

/** Where a person goes once signed in: the page they asked for, else home. */
export const afterSignIn = (next: string | null | undefined): string =>
  next && onThisSite(next) ? next : '/';

/** Sign-in with the reason said there, coming back to `path` after it. */
export const signInAgainPath = (path: string): string =>
  `/sign-in?ended=1${onThisSite(path) && path !== '/' ? `&next=${encodeURIComponent(path)}` : ''}`;

/**
 * A call the API refused because nobody is signed in any more. The open page asks to sign in
 * again on the spot, so what was typed stays; a page that cannot ask goes to sign-in.
 */
export function noteSessionEnded(error: ApiError): void {
  if (error.status !== 401 || error.code !== 'unauthenticated') return;
  if (listeners.size > 0) {
    for (const listener of listeners) listener();
    return;
  }
  if (typeof window === 'undefined' || window.location.pathname.startsWith('/sign-in')) return;
  window.location.assign(signInAgainPath(window.location.pathname + window.location.search));
}
