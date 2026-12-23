import { paymentHandling, payments, projects, type Transaction } from '@oneohm/database';
import { bankReferenceKey } from '@oneohm/domain';
import { and, eq, gt, isNull, ne, or, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { invalid } from '../../common/http/errors';

const undone = alias(payments, 'undone');

interface NewMoney {
  readonly projectId: string;
  readonly milestoneId: string;
  readonly method: string;
  readonly receivedOn: string;
  readonly reference?: string | null | undefined;
  readonly chequeNumber?: string | null | undefined;
  readonly chequeBank?: string | null | undefined;
}

/** The same transfer or cheque typed in a second time is refused, with where it already is. */
export async function assertNotRecordedBefore(tx: Transaction, input: NewMoney): Promise<void> {
  if (input.method === 'cheque') await assertNewCheque(tx, input);
  else await assertNewReference(tx, input);
}

/**
 * Money that still stands, other than the rest of one transfer or cheque split in two: on one
 * day, between payments of one customer (their home and their shop, say).
 */
const anotherPayment = (input: NewMoney) =>
  and(
    gt(payments.amountPaise, 0),
    eq(payments.paidFromCredit, false),
    isNull(undone.id),
    or(
      sql`${projects.customerId} <> (select p.customer_id from ${projects} p where p.id = ${input.projectId})`,
      ne(payments.receivedOn, input.receivedOn),
      eq(payments.milestoneId, input.milestoneId),
    ),
  );

const plain = (column: unknown) =>
  sql`regexp_replace(lower(coalesce(${column}, '')), '[^a-z0-9]', '', 'g')`;
const plainText = (value: string | null | undefined) =>
  (value ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * One bank transfer is recorded once. The same reference on another standing payment is
 * refused, unless one transfer paid two milestones of the same customer on the same day.
 * Two people saving it at once take turns, so the second one sees the first.
 */
async function assertNewReference(tx: Transaction, input: NewMoney): Promise<void> {
  const key = input.method === 'cash' ? null : bankReferenceKey(input.reference);
  if (!key) return;
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`oneohm:payment-ref:${key}`}))`);
  const [used] = await tx
    .select({ receipt: payments.receiptNumber, project: projects.code })
    .from(payments)
    .innerJoin(projects, eq(projects.id, payments.projectId))
    .leftJoin(undone, eq(undone.reversesPaymentId, payments.id))
    .where(
      and(
        sql`${plain(payments.reference)} = ${key}`,
        ne(payments.method, 'cash'),
        ne(payments.method, 'cheque'),
        anotherPayment(input),
      ),
    )
    .limit(1);
  if (!used) return;
  const where = [used.receipt, used.project].filter(Boolean).join(', ');
  throw invalid(`This reference is already used (${where}).`, {
    reference: `Already used: ${where}.`,
  });
}

/** A cheque is one piece of paper: its number and bank stand on one payment (or its split). */
async function assertNewCheque(tx: Transaction, input: NewMoney): Promise<void> {
  const number = plainText(input.chequeNumber);
  if (!number) return;
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`oneohm:cheque:${number}`}))`);
  const [used] = await tx
    .select({ receipt: payments.receiptNumber, project: projects.code })
    .from(paymentHandling)
    .innerJoin(payments, eq(payments.id, paymentHandling.paymentId))
    .innerJoin(projects, eq(projects.id, payments.projectId))
    .leftJoin(undone, eq(undone.reversesPaymentId, payments.id))
    .where(
      and(
        sql`${plain(paymentHandling.chequeNumber)} = ${number}`,
        sql`${plain(paymentHandling.chequeBank)} = ${plainText(input.chequeBank)}`,
        anotherPayment(input),
      ),
    )
    .limit(1);
  if (!used) return;
  const where = [used.receipt, used.project].filter(Boolean).join(', ');
  throw invalid(`This cheque is already recorded (${where}).`, {
    chequeNumber: `Already recorded: ${where}.`,
  });
}
