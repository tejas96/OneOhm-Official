import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from './api-error';
import { afterSignIn, noteSessionEnded, onSessionEnded, signInAgainPath } from './session-ended';

const refused = (status: number, code: string) => new ApiError(status, 'No.', code, {});

describe('a sign-in that ended', () => {
  let stop = () => {};
  afterEach(() => stop());

  it('tells the open page only when the sign-in itself is over', () => {
    const heard = vi.fn();
    stop = onSessionEnded(heard);
    noteSessionEnded(refused(401, 'bad_credentials'));
    noteSessionEnded(refused(403, 'forbidden'));
    expect(heard).not.toHaveBeenCalled();
    noteSessionEnded(refused(401, 'unauthenticated'));
    expect(heard).toHaveBeenCalledOnce();
  });

  it('comes back to the page, but only to one on this site', () => {
    expect(signInAgainPath('/leads?filter=new')).toBe(
      '/sign-in?ended=1&next=%2Fleads%3Ffilter%3Dnew',
    );
    expect(signInAgainPath('/')).toBe('/sign-in?ended=1');
    expect(signInAgainPath('//other.example')).toBe('/sign-in?ended=1');
  });

  it('opens the page asked for after sign-in, never another site', () => {
    expect(afterSignIn('/projects/1?tab=money')).toBe('/projects/1?tab=money');
    expect(afterSignIn(null)).toBe('/');
    expect(afterSignIn('//other.example')).toBe('/');
    expect(afterSignIn('/\\\\other.example')).toBe('/');
    expect(afterSignIn('https://other.example')).toBe('/');
    expect(afterSignIn('/\t/other.example')).toBe('/');
    expect(afterSignIn('/\n\\other.example')).toBe('/');
    expect(afterSignIn('other.example')).toBe('/');
  });
});
