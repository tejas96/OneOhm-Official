import {
  customerInvoices,
  type DatabaseExecutor,
  notifyHolders,
  PRICE_RISE_KEY,
  PRICE_RISE_NAMES,
  paymentMilestones,
  postMilestoneDue,
  projectActivities,
  projects,
  quotations,
  type Transaction,
} from '@oneohm/database';
import { formatInr } from '@oneohm/shared';
import { and, desc, eq, gte, sql } from 'drizzle-orm';
import { tellCustomerMilestonesDue } from '../online-payments/milestone-due-notice';
import { applyPendingCredit } from '../self-survey/survey-credit';

/** The payment a price rise adds when the last customer payment cannot take it. */
export const PRICE_RISE_LABEL = PRICE_RISE_NAMES['en-IN'];

/**
 * A survey revision the customer accepted (Flow A step 6): the project moves to it and
 * the budget locks. The price difference goes on the final customer payment while that
 * is still upcoming (nothing is booked for it yet); see `adjustFinalPayment` otherwise.
 */
export async function applyAcceptedRevision(
  tx: Transaction,
  quotationId: string,
  newTotalPaise: number,
  userId: string,
): Promise<void> {
  const [project] = await tx
    .select({ id: projects.id, code: projects.code, oldTotal: quotations.totalPaise })
    .from(projects)
    .innerJoin(quotations, eq(quotations.id, projects.quotationId))
    .where(eq(projects.revisionQuotationId, quotationId))
    .limit(1);
  if (!project) return;
  const difference = newTotalPaise - project.oldTotal;
  await tx
    .update(projects)
    .set({
      quotationId,
      budgetStatus: 'revised',
      budgetLockedAt: new Date(),
      revisionQuotationId: null,
      updatedAt: new Date(),
    })
    .where(eq(projects.id, project.id));
  const { fits, last, added } = await adjustFinalPayment(
    tx,
    project,
    difference,
    quotationId,
    userId,
  );
  const where =
    fits && last
      ? `; ${last.label} is now ${formatInr(last.amount + difference)}`
      : added
        ? `; a new payment of ${formatInr(added.amount)} is due now`
        : '';
  await tx.insert(projectActivities).values({
    projectId: project.id,
    kind: 'budget',
    message:
      difference === 0
        ? 'Customer accepted the survey revision. Budget locked.'
        : `Customer accepted the survey revision (${formatInr(difference)}). Budget locked${where}.`,
    userId,
  });
}

/** The project's last customer payment: where a price difference goes while it is upcoming. */
export async function lastCustomerPayment(db: DatabaseExecutor, projectId: string) {
  const [last] = await db
    .select({
      id: paymentMilestones.id,
      amount: paymentMilestones.amountPaise,
      status: paymentMilestones.status,
      label: paymentMilestones.label,
      position: paymentMilestones.position,
    })
    .from(paymentMilestones)
    .where(and(eq(paymentMilestones.projectId, projectId), eq(paymentMilestones.payer, 'customer')))
    .orderBy(desc(paymentMilestones.position))
    .limit(1);
  return last;
}

/**
 * Puts a price difference on the final customer payment while that is still upcoming and
 * can take it (PRD 3.5, 3.11). A rise it cannot take (it already fell due, or the bank pays
 * it all) becomes a new customer payment, due now; a fall it cannot take goes to finance.
 */
export async function adjustFinalPayment(
  tx: Transaction,
  project: { readonly id: string; readonly code: string },
  difference: number,
  quotationId: string,
  userId: string | null = null,
) {
  const last = await lastCustomerPayment(tx, project.id);
  const fits = last?.status === 'upcoming' && last.amount + difference > 0;
  if (difference !== 0 && last && fits)
    await tx
      .update(paymentMilestones)
      .set({ amountPaise: last.amount + difference, updatedAt: new Date() })
      .where(eq(paymentMilestones.id, last.id));
  const added =
    difference > 0 && !fits
      ? await addPriceRisePayment(tx, project, difference, last, quotationId, userId)
      : null;
  if (difference < 0 && !fits)
    await notifyHolders(tx, 'finance.record_payments', {
      kind: 'schedule_adjust',
      title: `The price on ${project.code} fell by ${formatInr(-difference)}`,
      body: 'The last customer payment could not take it. Refund the customer, or hold it as credit.',
      subject: { type: 'project', id: project.id, projectId: project.id },
      dedupeKey: `schedule_adjust:${quotationId}`,
    });
  // A payment that is upcoming with room can now take a self-survey discount that had nowhere to go.
  await applyPendingCredit(tx, project.id, null);
  if (difference !== 0) await tellInvoiceOutdated(tx, project, difference, quotationId);
  return { fits, last, added };
}

/**
 * QA F43: a tax invoice issued before the price changed stays at the old price (an issued
 * invoice is never edited). Whoever can cancel invoices hears it, to cancel it and issue
 * the new one; the project's invoice card says so too.
 */
async function tellInvoiceOutdated(
  tx: Transaction,
  project: { readonly id: string; readonly code: string },
  difference: number,
  quotationId: string,
): Promise<void> {
  const [issued] = await tx
    .select({ number: customerInvoices.number, totalPaise: customerInvoices.totalPaise })
    .from(customerInvoices)
    .where(and(eq(customerInvoices.projectId, project.id), eq(customerInvoices.status, 'issued')))
    .limit(1);
  if (!issued) return;
  const change =
    difference > 0 ? `rose by ${formatInr(difference)}` : `fell by ${formatInr(-difference)}`;
  await notifyHolders(tx, 'finance.approve_payments', {
    kind: 'invoice_outdated',
    title: `Invoice ${issued.number} is at the old price`,
    body: `The price on ${project.code} ${change}; the invoice says ${formatInr(issued.totalPaise)}. Cancel it and issue a new one.`,
    subject: { type: 'project', id: project.id, projectId: project.id },
    dedupeKey: `invoice_outdated:${quotationId}`,
  });
}

/**
 * The rise as its own customer payment, due now: booked as a receivable and asked for. It goes
 * just before an unpaid last payment, so that one stays the final payment; after a paid one (or
 * when the bank pays the rest) it is the final payment, and its link goes the usual final way.
 */
async function addPriceRisePayment(
  tx: Transaction,
  project: { readonly id: string; readonly code: string },
  amount: number,
  last: Awaited<ReturnType<typeof lastCustomerPayment>>,
  quotationId: string,
  userId: string | null,
): Promise<{ readonly label: string; readonly amount: number }> {
  const [end] = await tx
    .select({ position: sql<number>`coalesce(max(${paymentMilestones.position}), 0)` })
    .from(paymentMilestones)
    .where(eq(paymentMilestones.projectId, project.id));
  const before = last && last.status !== 'paid' ? last.position : null;
  if (before !== null)
    await tx
      .update(paymentMilestones)
      .set({ position: sql`${paymentMilestones.position} + 1`, updatedAt: new Date() })
      .where(
        and(eq(paymentMilestones.projectId, project.id), gte(paymentMilestones.position, before)),
      );
  const now = new Date();
  const [row] = await tx
    .insert(paymentMilestones)
    .values({
      projectId: project.id,
      key: PRICE_RISE_KEY,
      label: PRICE_RISE_LABEL,
      payer: 'customer',
      amountPaise: amount,
      trigger: PRICE_RISE_KEY,
      status: 'due',
      dueAt: now,
      position: before ?? Number(end?.position ?? 0) + 1,
    })
    .returning({ id: paymentMilestones.id });
  if (!row) throw new Error('Price rise payment insert returned nothing.');
  await postMilestoneDue(tx, row.id, userId);
  await tellCustomerMilestonesDue(tx, [row.id]);
  await notifyHolders(tx, 'finance.record_payments', {
    kind: 'schedule_adjust',
    title: `${formatInr(amount)} more is due on ${project.code}`,
    body: `The accepted revision raised the price. "${PRICE_RISE_LABEL}" (${formatInr(amount)}) is a new payment, due now; the customer is asked to pay.`,
    subject: { type: 'project', id: project.id, projectId: project.id },
    dedupeKey: `schedule_adjust:${quotationId}`,
  });
  return { label: PRICE_RISE_LABEL, amount };
}
