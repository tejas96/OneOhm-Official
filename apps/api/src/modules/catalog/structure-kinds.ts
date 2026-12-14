import type { StructureKindView } from '@oneohm/api-contracts';
import { type CostingCard, removedStructureKinds, structureKinds } from '@oneohm/domain';
import { invalid } from '../../common/http/errors';

/** The card's structure kinds as pickers list them: names and state, no prices. */
export const structureKindViews = (card: Pick<CostingCard, 'sites'>): StructureKindView[] =>
  structureKinds(card).map((kind) => ({
    key: kind.key,
    name: kind.site.name?.trim() || null,
    builtIn: kind.builtIn,
    archived: kind.archived,
  }));

/** Quotations keep their structure kind, so a saved card may archive a kind but not drop it. */
export function assertStructureKindsKept(
  previous: Pick<CostingCard, 'sites'>,
  next: Pick<CostingCard, 'sites'>,
): void {
  const removed = removedStructureKinds(previous, next);
  if (removed.length === 0) return;
  throw invalid(
    'A structure kind cannot be removed, only archived.',
    Object.fromEntries(removed.map((key) => [`sites.${key}`, 'Archive it instead.'])),
  );
}
