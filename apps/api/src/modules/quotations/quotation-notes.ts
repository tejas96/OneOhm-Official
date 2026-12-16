import type { QuotationDetail } from '@oneohm/api-contracts';
import { type Database, quotations } from '@oneohm/database';
import { and, eq, inArray } from 'drizzle-orm';
import { recordAudit } from '../../common/audit';
import type { Actor } from '../../common/auth/actor';
import { conflict } from '../../common/http/errors';
import { loadQuotationDetail } from './quotation-detail';

/**
 * Saves the quote's free notes. Only an open quote (draft or sent) takes changes; an
 * accepted, rejected or replaced one keeps its notes as they were.
 */
export async function setQuotationNotes(
  db: Database,
  actor: Actor,
  id: string,
  notes: string | null,
): Promise<QuotationDetail> {
  const value = notes?.trim() ? notes.trim() : null;
  await db.transaction(async (tx) => {
    const [saved] = await tx
      .update(quotations)
      .set({ notes: value, updatedAt: new Date() })
      .where(and(eq(quotations.id, id), inArray(quotations.status, ['draft', 'sent'])))
      .returning({ id: quotations.id });
    if (!saved)
      throw conflict('This quotation is closed. Its notes can no longer change.', 'not_open');
    await recordAudit(tx, actor.userId, 'quotation.notes_changed', 'quotation', id, {
      length: value?.length ?? 0,
    });
  });
  return loadQuotationDetail(db, id);
}
