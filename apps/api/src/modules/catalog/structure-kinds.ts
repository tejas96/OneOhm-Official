import type { Attachment, StructureKindView } from '@oneohm/api-contracts';
import { type CostingCard, removedStructureKinds, structureKinds } from '@oneohm/domain';
import { invalid } from '../../common/http/errors';

/** Company files are readable by signed-in users. Stable keys survive renames and archiving. */
export const structurePhotoCategory = (key: string) => `company_structure_${key}`;

/** No prices or storage keys are exposed to pickers. */
export const structureKindViews = (
  card: Pick<CostingCard, 'sites'>,
  photos: readonly { category: string; photo: Attachment }[] = [],
): StructureKindView[] =>
  structureKinds(card).map((kind) => ({
    key: kind.key,
    name: kind.site.name?.trim() || null,
    builtIn: kind.builtIn,
    archived: kind.archived,
    photos: photos
      .filter((entry) => entry.category === structurePhotoCategory(kind.key))
      .map((entry) => entry.photo),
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
