/**
 * The names of archived roles this change would newly give. Archived roles give no
 * permissions, so nobody may be given one; someone who already holds one keeps it until
 * it is taken off them.
 */
export function archivedRolesNewlyGiven(
  given: readonly { id: string; name: string; archived: boolean }[],
  alreadyHeld: ReadonlySet<string>,
): string[] {
  return given.filter((role) => role.archived && !alreadyHeld.has(role.id)).map((r) => r.name);
}
