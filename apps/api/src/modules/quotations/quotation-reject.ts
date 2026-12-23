import { leads, quotations, type Transaction } from '@oneohm/database';
import { and, eq } from 'drizzle-orm';
import { recordAudit } from '../../common/audit';
import { notFound } from '../../common/http/errors';
import { clearLeadNextAction, logLead } from '../crm/lead-history';
import { STAGE_LABEL } from '../crm/lead-labels';
import { changeTurnedDown } from '../project-changes/change-close';
import { projectAwaiting, revisionTurnedDown } from './project-revision';
import { quoteHasProject, startProjectNote } from './quotation-project';
import { assertStillOpen } from './quotation-steps';

/**
 * The customer said no: to an open quotation, or to one marked accepted that has no project
 * yet. The row is locked before it is checked, so a project cannot start on it at the same
 * moment ("Create project" locks the same row).
 */
export async function rejectInTx(
  tx: Transaction,
  id: string,
  reason: string,
  userId: string,
): Promise<void> {
  const [quotation] = await tx.select().from(quotations).where(eq(quotations.id, id)).for('update');
  if (!quotation) throw notFound('That quotation');
  const backedOut = quotation.status === 'accepted' && !(await quoteHasProject(tx, id));
  if (!backedOut) assertStillOpen(quotation);
  const now = new Date();
  await tx
    .update(quotations)
    .set({ status: 'rejected', rejectedAt: now, rejectionReason: reason, updatedAt: now })
    .where(eq(quotations.id, id));
  if (backedOut && quotation.leadId)
    await leadNotWon(tx, { id: quotation.leadId, number: quotation.number }, userId);
  const project = await projectAwaiting(tx, id);
  if (project) await revisionTurnedDown(tx, project, quotation, reason, userId);
  await changeTurnedDown(tx, id, reason, userId);
  await recordAudit(tx, userId, 'quotation.rejected', 'quotation', id, { reason });
}

/**
 * Accepting the quotation made the lead won, with "Start project" as the next action. Both
 * are taken back, unless another quotation of this lead is accepted.
 */
async function leadNotWon(
  tx: Transaction,
  lead: { readonly id: string; readonly number: string },
  userId: string,
): Promise<void> {
  await clearLeadNextAction(tx, lead.id, userId, startProjectNote(lead.number), 'Not needed');
  const [won] = await tx
    .select({ id: quotations.id })
    .from(quotations)
    .where(and(eq(quotations.leadId, lead.id), eq(quotations.status, 'accepted')))
    .limit(1);
  if (won) return;
  const [moved] = await tx
    .update(leads)
    .set({ stage: 'quoted', stepKey: null, wonAt: null, updatedAt: new Date() })
    .where(and(eq(leads.id, lead.id), eq(leads.stage, 'won')))
    .returning({ id: leads.id });
  if (!moved) return;
  const note = `Quotation ${lead.number} is not accepted any more. Moved back to ${STAGE_LABEL.quoted}.`;
  await logLead(tx, lead.id, userId, 'stage_change', note);
}
