import type { FactFieldInfo } from '@oneohm/api-contracts';
import { type DatabaseExecutor, products, projects, quotations } from '@oneohm/database';
import { panelWattageText } from '@oneohm/domain';
import { and, eq, inArray, isNotNull, or } from 'drizzle-orm';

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
      wattageWp: products.wattageWp,
      min: products.minWattageWp,
      max: products.maxWattageWp,
    })
    .from(projects)
    .innerJoin(quotations, eq(quotations.id, projects.quotationId))
    .innerJoin(products, eq(products.id, quotations.panelProductId))
    .where(
      and(
        inArray(projects.id, [...projectIds]),
        or(isNotNull(products.minWattageWp), isNotNull(products.maxWattageWp)),
      ),
    );
  return new Map(
    rows.map((row) => [
      row.projectId,
      {
        min: row.min,
        max: row.max,
        text: panelWattageText({ ...row, minWattageWp: row.min, maxWattageWp: row.max }),
      },
    ]),
  );
}

/** The panel wattage fact with the quoted range to warn against, when there is one. */
export function withPanelRange(field: FactFieldInfo, range: PanelRange | undefined): FactFieldInfo {
  if (field.key !== 'module_wattage' || !range) return field;
  return { ...field, range: { min: range.min, max: range.max, text: range.text } };
}
