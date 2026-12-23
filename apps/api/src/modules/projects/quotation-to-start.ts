import { type DatabaseExecutor, projects, quotations } from '@oneohm/database';
import { eq } from 'drizzle-orm';
import { conflict, notFound } from '../../common/http/errors';
import { assertSubsidyFree } from '../quotations/quotation-steps';

/**
 * The accepted quotation a project may start from: accepted, no project on it yet, and not
 * promising a subsidy another project of the same home already gets. Inside the transaction
 * it locks the quotation's row and checks again: two requests at the same moment both passed
 * the first check and made two projects (QA A-38).
 */
export async function quotationToStart(
  db: DatabaseExecutor,
  quotationId: string,
  options: { readonly lock?: boolean } = {},
): Promise<typeof quotations.$inferSelect> {
  const query = db.select().from(quotations).where(eq(quotations.id, quotationId)).limit(1);
  const [quotation] = await (options.lock ? query.for('update') : query);
  if (!quotation) throw notFound('That quotation');
  if (quotation.status !== 'accepted')
    throw conflict('Only an accepted quotation can become a project.', 'not_accepted');
  const [existing] = await db
    .select({ id: projects.id, code: projects.code, status: projects.status })
    .from(projects)
    .where(eq(projects.quotationId, quotation.id))
    .limit(1);
  if (existing?.status === 'cancelled')
    throw conflict(
      `This quotation was used for ${existing.code}, which is cancelled. Make a new quotation for a new project.`,
      'project_cancelled',
    );
  if (existing)
    throw conflict('A project already exists for this quotation.', `project_exists:${existing.id}`);
  await assertSubsidyFree(db, quotation, quotation.propertyId);
  return quotation;
}
