import { customers, projects, queueCustomerMessage, type Transaction } from '@oneohm/database';
import type { RefundMethod } from '@oneohm/domain';
import { formatInr } from '@oneohm/shared';
import { eq } from 'drizzle-orm';

const REFUND_WAY: Readonly<Record<RefundMethod, string>> = {
  bank_transfer: 'to you by bank transfer',
  upi: 'to you by UPI',
  razorpay: 'to the card or account you paid from',
  cheque: 'to you by cheque',
  cash: 'to you in cash',
};

/**
 * QA F35: the customer hears that money went back to them, on the approved project update
 * template (WhatsApp, then SMS), once per refund.
 */
export async function tellCustomerRefunded(
  tx: Transaction,
  projectId: string,
  refundId: string,
  input: {
    readonly amountPaise: number;
    readonly method: RefundMethod;
    readonly reference?: string | null | undefined;
  },
): Promise<void> {
  const [row] = await tx
    .select({ code: projects.code, name: customers.name, phone: customers.phoneE164 })
    .from(projects)
    .innerJoin(customers, eq(customers.id, projects.customerId))
    .where(eq(projects.id, projectId))
    .limit(1);
  if (!row) return;
  const reference = input.reference?.trim() ? ` (reference ${input.reference.trim()})` : '';
  await queueCustomerMessage(
    tx,
    row.phone,
    'project_milestone',
    {
      customer: row.name,
      project: row.code,
      milestone: `we refunded ${formatInr(input.amountPaise)} ${REFUND_WAY[input.method]}${reference}`,
    },
    `refund:${refundId}`,
  );
}
