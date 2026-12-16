import { nextInSeries, quotations, type Transaction } from '@oneohm/database';
import { and, eq, inArray, sql } from 'drizzle-orm';

export interface NumberSlot {
  readonly number: string;
  readonly revision: number;
  readonly previousQuotationId: string | null;
  /** The previous revision's notes, carried forward so they are not lost. */
  readonly notes: string | null;
}

export interface RevisionOf {
  readonly id: string;
  readonly number: string;
  readonly revision: number;
}

/**
 * The number and revision for a new quotation. A new quote on a site with an open one
 * replaces it as the next revision; a revision of an accepted quote (after the survey)
 * keeps its number. Otherwise a fresh number for the year, e.g. OH-Q-2026-0004.
 */
export async function numberFor(
  tx: Transaction,
  propertyId: string,
  today: string,
  revisionOf?: RevisionOf,
): Promise<NumberSlot> {
  if (revisionOf)
    return {
      number: revisionOf.number,
      revision: revisionOf.revision + 1,
      previousQuotationId: revisionOf.id,
      notes: await notesOf(tx, revisionOf.id),
    };
  const [previous] = await tx
    .select({
      id: quotations.id,
      number: quotations.number,
      revision: quotations.revision,
      notes: quotations.notes,
    })
    .from(quotations)
    .where(
      and(eq(quotations.propertyId, propertyId), inArray(quotations.status, ['draft', 'sent'])),
    )
    .orderBy(sql`${quotations.revision} desc`)
    .limit(1);
  if (previous) {
    await tx
      .update(quotations)
      .set({ status: 'superseded', updatedAt: new Date() })
      .where(eq(quotations.id, previous.id));
    return {
      number: previous.number,
      revision: previous.revision + 1,
      previousQuotationId: previous.id,
      notes: previous.notes,
    };
  }
  const number = await nextInSeries(tx, {
    column: quotations.number,
    prefix: `OH-Q-${today.slice(0, 4)}-`,
    width: 4,
    lockKey: 'quotation',
  });
  return { number, revision: 1, previousQuotationId: null, notes: null };
}

async function notesOf(tx: Transaction, id: string): Promise<string | null> {
  const [row] = await tx
    .select({ notes: quotations.notes })
    .from(quotations)
    .where(eq(quotations.id, id));
  return row?.notes ?? null;
}
