import type { QuotationDetail } from '@oneohm/api-contracts';
import { type DatabaseExecutor, outbox } from '@oneohm/database';
import { desc, like, or } from 'drizzle-orm';

export type QuoteDelivery = NonNullable<QuotationDetail['delivery']>;

/** Whether a queued message went out, from its outbox row. */
export function deliveryOf(row: {
  readonly channel: string;
  readonly status: string;
  readonly receipt: string | null;
}): QuoteDelivery {
  const channel = row.channel === 'sms' ? 'sms' : 'whatsapp';
  if (row.receipt === 'failed') return { channel, state: 'not_sent' };
  if (row.status === 'sent') return { channel, state: 'sent' };
  return { channel, state: row.status === 'pending' ? 'waiting' : 'not_sent' };
}

/**
 * How the last send of a quotation went: its approved message, or the buttons that go with
 * the PDF in an open chat. Null when no message was made (a customer told in person). The
 * team reads this instead of "the customer has it" (QA A-28).
 */
export async function quoteDelivery(
  db: DatabaseExecutor,
  quotationId: string,
): Promise<QuoteDelivery | null> {
  const [row] = await db
    .select({ channel: outbox.channel, status: outbox.status, receipt: outbox.deliveryStatus })
    .from(outbox)
    .where(
      or(
        like(outbox.dedupeKey, `quotation_sent:${quotationId}%`),
        like(outbox.dedupeKey, `quote_buttons:${quotationId}%`),
      ),
    )
    .orderBy(desc(outbox.createdAt))
    .limit(1);
  return row ? deliveryOf(row) : null;
}

/**
 * The key of a send. "Send again" is a new message, so it has its own key: with the first
 * key it was taken for the same message and nothing went. Two presses in one minute are one.
 */
export function sendKey(quotationId: string, again: boolean, now: Date): string {
  const first = `quotation_sent:${quotationId}`;
  return again ? `${first}:again:${now.toISOString().slice(0, 16)}` : first;
}
