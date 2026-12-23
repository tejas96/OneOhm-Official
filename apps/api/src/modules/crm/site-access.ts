import { type DatabaseExecutor, leads, properties } from '@oneohm/database';
import { and, eq, isNull, or, type SQL } from 'drizzle-orm';
import { type Actor, can } from '../../common/auth/actor';
import { invalid, notFound } from '../../common/http/errors';
import { assertLeadVisible } from './lead-read';

/** The leads that open a site to this person: their own, on that site or with no site yet. */
function ownLeadOn(actor: Actor): SQL {
  return and(
    or(eq(leads.ownerUserId, actor.userId), eq(leads.resellerUserId, actor.userId)),
    or(
      eq(leads.propertyId, properties.id),
      and(isNull(leads.propertyId), eq(leads.customerId, properties.customerId)),
    ),
  ) as SQL;
}

/**
 * Staff with `customers.view` open every site. Everyone else (a reseller) only the sites of
 * their own leads (PRD 4.8); any other site is "not found", as for leads and quotations.
 */
export async function assertSiteAccess(
  db: DatabaseExecutor,
  actor: Actor,
  propertyId: string,
): Promise<void> {
  if (can(actor, 'customers.view')) return;
  const [row] = await db
    .select({ id: properties.id })
    .from(properties)
    .innerJoin(leads, ownLeadOn(actor))
    .where(eq(properties.id, propertyId))
    .limit(1);
  if (!row) throw notFound('That site');
}

/**
 * A quotation is made for a site this person may open. A lead named with it must be one
 * they may see, and that same customer's: it is moved to "quoted" and later "won".
 */
export async function assertMayQuote(
  db: DatabaseExecutor,
  actor: Actor,
  input: { readonly propertyId: string; readonly leadId?: string | null | undefined },
): Promise<void> {
  await assertSiteAccess(db, actor, input.propertyId);
  if (!input.leadId) return;
  await assertLeadVisible(db, actor, input.leadId);
  const [lead] = await db
    .select({ lead: leads.customerId, site: properties.customerId })
    .from(leads)
    .innerJoin(properties, eq(properties.id, input.propertyId))
    .where(eq(leads.id, input.leadId))
    .limit(1);
  if (lead?.lead && lead.lead !== lead.site)
    throw invalid('That lead is for another customer.', { leadId: 'Another customer’s lead.' });
}
