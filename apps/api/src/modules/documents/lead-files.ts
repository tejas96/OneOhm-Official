import type { DocumentRecord, UploadFields } from '@oneohm/api-contracts';
import { type DatabaseExecutor, documents, leads } from '@oneohm/database';
import { and, eq, isNull, or, type SQL } from 'drizzle-orm';
import { type Actor, can } from '../../common/auth/actor';
import { forbidden, invalid, notFound } from '../../common/http/errors';
import { leadVisibility } from '../crm/lead-read';
import { canUploadDocuments, canViewAllDocuments } from './document-access';
import { visiblePapers } from './document-reach';
import { currentProjectFiles, presentDocuments } from './document-read';

interface LeadSite {
  readonly customerId: string | null;
  readonly propertyId: string | null;
}

/** The lead as the actor may see it (a reseller: only their own), with its customer and site. */
async function visibleLead(db: DatabaseExecutor, actor: Actor, leadId: string): Promise<LeadSite> {
  const [lead] = await db
    .select({ customerId: leads.customerId, propertyId: leads.propertyId })
    .from(leads)
    .where(and(eq(leads.id, leadId), leadVisibility(actor)))
    .limit(1);
  if (!lead) throw notFound('That lead');
  return lead;
}

type LinkFields = Pick<
  UploadFields,
  'leadId' | 'taskId' | 'projectId' | 'customerId' | 'propertyId'
>;

/**
 * A paper for a lead (PRD 4.5: electricity bill, ID proof) is kept on the lead's
 * customer and site, so it is there when the lead becomes a project. Working the lead
 * (`leads.manage`) is enough to add one, which lets a reseller do it for their own
 * leads only. Refused when the fields point elsewhere or the lead has no site yet.
 */
export async function leadUploadLinks(
  db: DatabaseExecutor,
  actor: Actor,
  leadId: string,
  fields: LinkFields,
): Promise<{ customerId: string; propertyId: string | undefined }> {
  if (fields.taskId || fields.projectId) {
    throw invalid('A lead’s paper is kept on the customer, not on a project.', {
      leadId: 'Send it without a project or task.',
    });
  }
  if (!can(actor, 'leads.manage') && !canUploadDocuments(actor)) throw forbidden();
  const lead = await visibleLead(db, actor, leadId);
  if (!lead.customerId) {
    throw invalid('Add the site to this lead first, then its papers.', {
      leadId: 'Add the site first.',
    });
  }
  const otherCustomer = fields.customerId && fields.customerId !== lead.customerId;
  const otherSite = fields.propertyId && fields.propertyId !== lead.propertyId;
  if (otherCustomer || otherSite) {
    throw invalid('That customer or site is not this lead’s.', { leadId: 'Wrong lead.' });
  }
  return { customerId: lead.customerId, propertyId: lead.propertyId ?? undefined };
}

/**
 * Which files a lead screen lists: papers filed on the lead itself (for example a bill
 * sent on WhatsApp before the lead has a site), plus the papers on the lead's customer
 * outside any project or task. Without `documents.view` (resellers), only the ones the
 * person added.
 */
export async function leadFilesScope(
  db: DatabaseExecutor,
  actor: Actor,
  leadId: string,
): Promise<SQL> {
  const lead = await visibleLead(db, actor, leadId);
  const onLead = eq(documents.leadId, leadId);
  const mine = lead.customerId ? or(onLead, eq(documents.customerId, lead.customerId)) : onLead;
  const conditions: SQL[] = [mine as SQL, isNull(documents.projectId), isNull(documents.taskId)];
  const visible = canViewAllDocuments(actor)
    ? visiblePapers(actor)
    : eq(documents.uploadedByUserId, actor.userId);
  if (visible) conditions.push(visible);
  return and(...conditions) as SQL;
}

/** The files a lead screen lists, optionally of one kind. */
export async function leadFileRecords(
  db: DatabaseExecutor,
  actor: Actor,
  leadId: string,
  category?: string,
): Promise<DocumentRecord[]> {
  const conditions: SQL[] = [currentProjectFiles, await leadFilesScope(db, actor, leadId)];
  if (category) conditions.push(eq(documents.category, category));
  return presentDocuments(db, and(...conditions) as SQL);
}
