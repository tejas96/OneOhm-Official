import { type DatabaseExecutor, otpChallenges, signInAttempts } from '@oneohm/database';
import { and, eq, gt, isNull, type SQL, sql } from 'drizzle-orm';
import { tooMany } from '../http/errors';

/**
 * Wrong tries allowed inside the window. The one who types them is shut out, not the person
 * they aim at: `perSender` counts one name from one address, `perAddress` everything one
 * address tries. `perIdentifier` stops guessing one name from many addresses, but never for
 * an address where that person has signed in before (QA A-01).
 */
export const LOCKOUT = {
  perSender: 5,
  perAddress: 20,
  perIdentifier: 30,
  windowMinutes: 15,
  knownAddressDays: 90,
} as const;
const OTP_WINDOW_MINUTES = 10;

const since = (minutes: number) => new Date(Date.now() - minutes * 60_000);

/** The wrong tries of the last minutes, and whether the person signs in from here. */
export interface RecentTries {
  /** This name, from this address. */
  readonly bySender: number;
  /** Any name, from this address. */
  readonly byAddress: number;
  /** This name, from every address. */
  readonly onIdentifier: number;
  readonly knownAddress: boolean;
}

export function isLockedOut(tries: RecentTries): boolean {
  if (tries.bySender >= LOCKOUT.perSender || tries.byAddress >= LOCKOUT.perAddress) return true;
  return tries.onIdentifier >= LOCKOUT.perIdentifier && !tries.knownAddress;
}

async function attempts(db: DatabaseExecutor, ...where: SQL[]): Promise<number> {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(signInAttempts)
    .where(and(...where));
  return row?.count ?? 0;
}

/** Refuses to check a password after too many recent wrong tries (PRD 7.3). */
export async function assertNotLocked(
  db: DatabaseExecutor,
  identifier: string,
  ip: string | null,
): Promise<void> {
  const name = eq(signInAttempts.identifier, identifier);
  const here = ip ? eq(signInAttempts.ip, ip) : isNull(signInAttempts.ip);
  const wrong = [
    eq(signInAttempts.success, false),
    gt(signInAttempts.createdAt, since(LOCKOUT.windowMinutes)),
  ];
  const known = gt(signInAttempts.createdAt, since(LOCKOUT.knownAddressDays * 24 * 60));
  const [bySender, byAddress, onIdentifier, signedInHere] = await Promise.all([
    attempts(db, name, here, ...wrong),
    ip ? attempts(db, here, ...wrong) : 0,
    attempts(db, name, ...wrong),
    ip ? attempts(db, name, here, known, eq(signInAttempts.success, true)) : 0,
  ]);
  if (isLockedOut({ bySender, byAddress, onIdentifier, knownAddress: signedInHere > 0 }))
    throw tooMany(
      `Too many wrong tries. Wait ${LOCKOUT.windowMinutes} minutes, or ask an admin to reset your password.`,
    );
}

export async function recordAttempt(
  db: DatabaseExecutor,
  attempt: {
    identifier: string;
    /** password_reset: a code typed to set or reset the web password. */
    method: 'password' | 'otp' | 'customer_otp' | 'password_reset';
    ip: string | null;
    userId: string | null;
    success: boolean;
  },
): Promise<void> {
  await db.insert(signInAttempts).values(attempt);
}

/** At most a few codes per phone in a short time, so nobody floods a number with SMS. */
export async function assertOtpBudget(
  db: DatabaseExecutor,
  phoneE164: string,
  purpose: string,
  perWindow: number,
): Promise<void> {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(otpChallenges)
    .where(
      and(
        eq(otpChallenges.phoneE164, phoneE164),
        eq(otpChallenges.purpose, purpose),
        gt(otpChallenges.createdAt, since(OTP_WINDOW_MINUTES)),
      ),
    );
  if ((row?.count ?? 0) >= perWindow)
    throw tooMany(`Too many codes asked for. Wait ${OTP_WINDOW_MINUTES} minutes and try again.`);
}
