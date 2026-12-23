interface RolePatch {
  readonly name?: string | undefined;
  readonly description?: string | undefined;
  readonly capabilities?: readonly string[] | undefined;
  readonly archived?: boolean | undefined;
}

/**
 * What a save changed on a role, for the activity log: the rights added and taken away, not
 * the whole list, so the log answers "who gave Sales this right?".
 */
export function roleChange(
  role: { readonly name: string; readonly description: string | null },
  held: readonly string[],
  patch: RolePatch,
): Record<string, unknown> {
  const wanted = patch.capabilities;
  const added = wanted?.filter((right) => !held.includes(right)) ?? [];
  const removed = wanted ? held.filter((right) => !wanted.includes(right)) : [];
  const renamed = patch.name !== undefined && patch.name !== role.name;
  return {
    role: role.name,
    ...(renamed ? { newName: patch.name } : {}),
    ...(added.length > 0 ? { rightsAdded: [...new Set(added)].sort() } : {}),
    ...(removed.length > 0 ? { rightsRemoved: [...removed].sort() } : {}),
    ...(patch.description !== undefined && patch.description !== (role.description ?? '')
      ? { description: patch.description }
      : {}),
    ...(patch.archived !== undefined ? { archived: patch.archived } : {}),
  };
}
