import { type DatabaseExecutor, holdersOf } from '@oneohm/database';
import type { Capability } from '@oneohm/domain';
import type { Actor } from './auth/actor';
import { conflict } from './http/errors';

/**
 * Maker and checker (QA F41): nobody approves what they raised, recorded or entered while
 * someone else holds the right to approve it, the same rule as tasks, leave and travel.
 * When they are the only one who can, it goes through and the caller's audit marks it as
 * self-approved, so a one-person office is never stuck. Returns true in that case.
 */
export async function approvingOwn(
  db: DatabaseExecutor,
  actor: Actor,
  makerId: string | null,
  capability: Capability,
  message: string,
): Promise<boolean> {
  if (!makerId || makerId !== actor.userId) return false;
  const others = (await holdersOf(db, capability)).filter((id) => id !== actor.userId);
  if (others.length > 0) throw conflict(message, 'own');
  return true;
}
