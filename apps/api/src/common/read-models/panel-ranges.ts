import type { FactFieldInfo } from '@oneohm/api-contracts';
import { type DatabaseExecutor, products, projects, quotations } from '@oneohm/database';
import { panelWattageText } from '@oneohm/domain';
import { eq, inArray, sql } from 'drizzle-orm';
import { asQuoted } from '../../modules/quotations/quoted-products';

export interface PanelRange {
  readonly min: number | null;
  readonly max: number | null;
  readonly text: string;
}

/**
 * The quoted panel's wattage range per project, for projects whose panel has one (catalog
 * spec §1). A recorded panel wattage outside it is a warning on the form, never a block.
 */
export async function quotedPanelRanges(
  db: DatabaseExecutor,
  projectIds: readonly string[],
): Promise<Map<string, PanelRange>> {
  if (projectIds.length === 0) return new Map();
  const rows = await db
    .select({
      projectId: projects.id,
      id: products.id,
      wattageWp: products.wattageWp,
      minWattageWp: products.minWattageWp,
      maxWattageWp: products.maxWattageWp,
      products: sql<unknown>`${quotations.snapshot} -> 'products'`,
    })
    .from(projects)
    .innerJoin(quotations, eq(quotations.id, projects.quotationId))
    .innerJoin(products, eq(products.id, quotations.panelProductId))
    .where(inArray(projects.id, [...projectIds]));
  return new Map(
    rows.flatMap((row) => {
      const panel = asQuoted(row, row);
      const { minWattageWp: min, maxWattageWp: max } = panel;
      return min || max ? [[row.projectId, { min, max, text: panelWattageText(panel) }]] : [];
    }),
  );
}

/** The panel wattage fact with the quoted range to warn against, when there is one. */
export function withPanelRange(field: FactFieldInfo, range: PanelRange | undefined): FactFieldInfo {
  if (field.key !== 'module_wattage' || !range) return field;
  return { ...field, range: { min: range.min, max: range.max, text: range.text } };
}
