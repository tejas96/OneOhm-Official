import { type DatabaseExecutor, leads } from '@oneohm/database';
import { and, eq, notInArray, sql } from 'drizzle-orm';
import type { Actor } from '../../common/auth/actor';
import { conflict } from '../../common/http/errors';
import { leadVisibility } from './lead-read';

/**
 * One open lead per number. Takes the number's turn first (the same turn the website, WhatsApp
 * and ad leads take), so two saves at once cannot both find it free. Call it inside the
 * transaction that adds the lead: the turn lasts until that ends.
 */
export async function assertNoOpenLead(
  tx: DatabaseExecutor,
  actor: Actor,
  phone: string,
): Promise<void> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${phone}))`);
  const [open] = await tx
    .select({ id: leads.id, name: leads.name })
    .from(leads)
    .where(and(eq(leads.phoneE164, phone), notInArray(leads.stage, ['won', 'lost'])))
    .limit(1);
  if (!open) return;
  if (await visibleOpenLead(tx, actor, phone))
    throw conflict(
      `${open.name} already has an open lead with this number.`,
      `duplicate_lead:${open.id}`,
    );
  throw conflict(
    'Someone else in the team already has an open lead with this number. Ask the office.',
    'duplicate_lead',
  );
}

/** The open lead of a number, when this person may see it: a reseller only sees their own. */
export async function visibleOpenLead(
  db: DatabaseExecutor,
  actor: Actor,
  phone: string,
): Promise<{ id: string; name: string } | null> {
  const [lead] = await db
    .select({ id: leads.id, name: leads.name })
    .from(leads)
    .where(
      and(
        eq(leads.phoneE164, phone),
        notInArray(leads.stage, ['won', 'lost']),
        leadVisibility(actor),
      ),
    )
    .limit(1);
  return lead ?? null;
}
