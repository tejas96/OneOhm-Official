import type { Role } from '@oneohm/api-contracts';

/** Staff roles only; an archived one stays on show while the guide still has it. */
export const pickableRoles = (roles: readonly Role[], chosen: readonly string[]): Role[] =>
  roles.filter((role) => role.kind === 'staff' && (!role.archived || chosen.includes(role.key)));
