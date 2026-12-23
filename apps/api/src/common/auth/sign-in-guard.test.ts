import { describe, expect, it } from 'vitest';
import { isLockedOut, LOCKOUT, type RecentTries } from './sign-in-guard';

const tries = (over: Partial<RecentTries> = {}): RecentTries => ({
  bySender: 0,
  byAddress: 0,
  onIdentifier: 0,
  knownAddress: false,
  ...over,
});

describe('sign-in lock', () => {
  it('shuts out the address that types wrong passwords', () => {
    expect(isLockedOut(tries({ bySender: LOCKOUT.perSender - 1 }))).toBe(false);
    expect(isLockedOut(tries({ bySender: LOCKOUT.perSender }))).toBe(true);
    expect(isLockedOut(tries({ byAddress: LOCKOUT.perAddress }))).toBe(true);
  });

  it('does not lock the real person out when a stranger guesses elsewhere (QA A-01)', () => {
    expect(isLockedOut(tries({ onIdentifier: LOCKOUT.perSender }))).toBe(false);
    expect(isLockedOut(tries({ onIdentifier: 500, knownAddress: true }))).toBe(false);
  });

  it('stops guessing one name from many new addresses', () => {
    expect(isLockedOut(tries({ onIdentifier: LOCKOUT.perIdentifier }))).toBe(true);
  });
});
