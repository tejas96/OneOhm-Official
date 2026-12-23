import type { Capability } from './capabilities';

export interface GrantableRole {
  readonly id: string;
  readonly name: string;
  readonly capabilities: readonly Capability[];
}

/**
 * The names of roles beyond this person's own permissions. Someone who manages roles
 * reaches any role; anyone else (HR adding staff) only roles whose permissions they
 * already hold. It guards giving or taking a role, so nobody can hand themselves or anyone
 * else more power than they have.
 */
export function rolesOutOfReach(
  held: ReadonlySet<Capability>,
  roles: readonly GrantableRole[],
): string[] {
  if (held.has('roles.manage')) return [];
  return roles
    .filter((role) => role.capabilities.some((capability) => !held.has(capability)))
    .map((role) => role.name);
}

/** Rights that change who may do what, handle money, or open ID and bank numbers. */
const POWERS: ReadonlySet<Capability> = new Set([
  'roles.manage',
  'settings.manage',
  'people.manage',
  'audit.view',
  'finance.view',
  'finance.record_payments',
  'finance.approve_payments',
  'people.identity',
  'customers.identity',
]);

/**
 * The names of roles whose holders' sign-in this person may not change. Whoever sets a mobile
 * number can sign in with it, so a role with a power they do not hold is out of reach. The
 * rest stay in reach: HR gives a crew member's new number without holding crew rights.
 */
export function signInOutOfReach(
  held: ReadonlySet<Capability>,
  roles: readonly GrantableRole[],
): string[] {
  return rolesOutOfReach(
    held,
    roles.map((role) => ({
      ...role,
      capabilities: role.capabilities.filter((capability) => POWERS.has(capability)),
    })),
  );
}
