import { type Database, outbox, recordDeliveryFailure, tellChatSendFailed } from '@oneohm/database';
import { withoutQueryValues } from '@oneohm/shared';
import { and, eq } from 'drizzle-orm';
import { queueFlowFallback } from './flow-fallback';

/**
 * Marks a still-pending message failed so the office sees it and can resend it
 * (Settings → Automation runs, PRD 7.1); a chat message that never arrived also tells
 * the chat's people. A row that already finished is left alone.
 */
export async function failPendingDelivery(db: Database, id: string, why: string): Promise<void> {
  const reason = withoutQueryValues(why);
  const failed = await db.transaction(async (tx) => {
    const rows = await tx
      .update(outbox)
      .set({ status: 'failed', lastError: reason })
      .where(and(eq(outbox.id, id), eq(outbox.status, 'pending')))
      .returning({ id: outbox.id });
    if (rows.length > 0) {
      await tellChatSendFailed(tx, id);
      await queueFlowFallback(tx, id, reason);
    }
    return rows;
  });
  if (failed.length > 0) await recordDeliveryFailure(db, id, reason);
}
