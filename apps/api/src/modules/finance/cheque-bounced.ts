import type { HandledPayment } from '@oneohm/api-contracts';
import {
  customers,
  notify,
  projects,
  queueCustomerMessage,
  type Transaction,
} from '@oneohm/database';
import { formatInr } from '@oneohm/shared';
import { eq } from 'drizzle-orm';

/**
 * A returned cheque: the project's manager and the customer both hear that it is due again.
 * On a cancelled project nothing is due, so only the manager hears that the money never came.
 */
export async function tellChequeBounced(tx: Transaction, cheque: HandledPayment): Promise<void> {
  const [project] = await tx
    .select({ manager: projects.managerUserId, status: projects.status })
    .from(projects)
    .where(eq(projects.id, cheque.projectId));
  const cancelled = project?.status === 'cancelled';
  if (project?.manager) {
    await notify(
      tx,
      { userId: project.manager },
      {
        kind: 'cheque_bounced',
        title: `Cheque bounced on ${cheque.projectCode}`,
        body: `${formatInr(cheque.amountPaise)} from ${cheque.customer}. ${
          cancelled
            ? 'The project is cancelled, so this money never came: do not refund it.'
            : 'The milestone is due again.'
        }`,
        subject: { type: 'project', id: cheque.projectId, projectId: cheque.projectId },
        dedupeKey: `cheque_bounced:${cheque.paymentId}`,
      },
    );
  }
  if (cancelled) return;
  // QA F50: the customer heard "payment received" for it, so they hear it came back.
  const [payer] = await tx
    .select({ phone: customers.phoneE164 })
    .from(projects)
    .innerJoin(customers, eq(customers.id, projects.customerId))
    .where(eq(projects.id, cheque.projectId))
    .limit(1);
  if (payer) {
    const number = cheque.chequeNumber ? ` number ${cheque.chequeNumber}` : '';
    await queueCustomerMessage(
      tx,
      payer.phone,
      'project_milestone',
      {
        customer: cheque.customer,
        project: cheque.projectCode,
        milestone: `the bank returned your cheque${number} for ${formatInr(cheque.amountPaise)}, so this payment is due again. Please pay another way or give us a new cheque`,
      },
      `cheque_bounced:${cheque.paymentId}`,
    );
  }
}
