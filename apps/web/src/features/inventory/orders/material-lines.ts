import type { ProjectMaterial } from '@oneohm/api-contracts';
import { asUnit } from '@oneohm/domain';
import { type LineDraft, newLineKey } from './order-lines-editor';

/** Lines for what the project still needs that is not yet on an order. */
export function linesFromMaterial(material: ProjectMaterial): LineDraft[] {
  return material.requirements
    .filter((row) => row.needed - row.ordered > 0)
    .map((row) => ({
      key: newLineKey(),
      kind: 'product',
      productId: row.productId,
      description: row.name,
      unit: asUnit(row.unit),
      quantity: String(Math.round((row.needed - row.ordered) * 1000) / 1000),
      ratePaise: row.ratePaise,
      taxRateBp: row.taxRateBp,
    }));
}
