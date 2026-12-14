import type { CustomerGroupRef } from '@oneohm/api-contracts';
import { filterOptions } from '@oneohm/design-system/web';

export type PickerRow =
  | { readonly kind: 'none' }
  | { readonly kind: 'group'; readonly group: CustomerGroupRef }
  | { readonly kind: 'create'; readonly name: string };

/** One space between words, as the server saves it. */
export const tidyName = (name: string): string => name.trim().replace(/\s+/g, ' ');

/**
 * What the picker lists for what was typed: "No group" while nothing is typed, the active
 * groups that match, and "Create group …" when no group has exactly that name (any case).
 * An archived group is only listed when it is the customer's current one.
 */
export function pickerRows(
  groups: readonly CustomerGroupRef[],
  typed: string,
  currentId: string | null,
): PickerRow[] {
  const name = tidyName(typed);
  const offered = groups.filter((group) => group.active || group.id === currentId);
  const matches = filterOptions(
    offered.map((group) => ({ value: group.id, label: group.name })),
    name,
  ).flatMap((option) => offered.filter((group) => group.id === option.value));
  const rows: PickerRow[] = name ? [] : [{ kind: 'none' }];
  rows.push(...matches.map((group) => ({ kind: 'group' as const, group })));
  const exact = groups.some((group) => group.name.toLowerCase() === name.toLowerCase());
  if (name.length >= 2 && !exact) rows.push({ kind: 'create', name });
  return rows;
}
