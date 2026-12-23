import type { RoleKind } from './capabilities';

/** Desk work inside OneOhm: no contractor's crew is ever given these tasks. */
const OFFICE_ROLES: ReadonlySet<string> = new Set([
  'marketing',
  'sales',
  'loan',
  'store',
  'accounts',
  'procurement',
  'hr',
  'admin',
  'super_admin',
]);

/** A role whose tasks a contractor's crew can take. Roles the owner adds count too. */
export const isCrewWork = (role: { readonly key: string; readonly kind: RoleKind }): boolean =>
  role.kind !== 'reseller' && !OFFICE_ROLES.has(role.key);
