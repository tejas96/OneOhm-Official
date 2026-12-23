import type { FactFieldInfo } from '@oneohm/api-contracts';
import { type DatabaseExecutor, projects, quotations, rateCards } from '@oneohm/database';
import { type CostingCard, structureChoices, toCostingCard } from '@oneohm/domain';
import { desc, eq, inArray } from 'drizzle-orm';

/** Today's structure kinds and the kind a project's accepted quotation has. */
export async function projectStructure(
  db: DatabaseExecutor,
  projectId: string,
): Promise<{ readonly card: CostingCard; readonly quoted: string } | null> {
  const card = await latestCard(db);
  const [row] = await db
    .select({ quoted: quotations.structureType })
    .from(projects)
    .innerJoin(quotations, eq(quotations.id, projects.quotationId))
    .where(eq(projects.id, projectId))
    .limit(1);
  return card && row ? { card, quoted: row.quoted } : null;
}

async function latestCard(db: DatabaseExecutor): Promise<CostingCard | null> {
  const [row] = await db
    .select({ rates: rateCards.rates })
    .from(rateCards)
    .orderBy(desc(rateCards.updatedAt))
    .limit(1);
  return row ? toCostingCard(row.rates) : null;
}

/** The structures each project's survey may pick: the rate card's, and the quoted one. */
export async function projectStructureChoices(
  db: DatabaseExecutor,
  projectIds: readonly string[],
): Promise<Map<string, readonly string[]>> {
  if (projectIds.length === 0) return new Map();
  const card = await latestCard(db);
  if (!card) return new Map();
  const rows = await db
    .select({ projectId: projects.id, quoted: quotations.structureType })
    .from(projects)
    .innerJoin(quotations, eq(quotations.id, projects.quotationId))
    .where(inArray(projects.id, [...projectIds]));
  return new Map(rows.map((row) => [row.projectId, structureChoices(card, row.quoted)]));
}

/** The project's own choices for `factProblems`; empty keeps the built-in ones. */
export async function projectFactChoices(
  db: DatabaseExecutor,
  projectId: string,
): Promise<Record<string, readonly string[]>> {
  const structures = (await projectStructureChoices(db, [projectId])).get(projectId);
  return structures ? { structure_type: structures } : {};
}

/** The structure fact with the project's own choices. */
export const withStructureChoices = (
  field: FactFieldInfo,
  choices: readonly string[] | undefined,
): FactFieldInfo =>
  field.key === 'structure_type' && choices ? { ...field, options: [...choices] } : field;
