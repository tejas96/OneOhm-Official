import {
  goodsReceipts,
  payables,
  projects,
  purchaseOrders,
  type Transaction,
} from '@oneohm/database';
import { financialYearStart, paperNumberKey } from '@oneohm/domain';
import { todayIn } from '@oneohm/shared';
import { and, eq, isNull, ne, or, sql } from 'drizzle-orm';
import { assertNearDueDate } from '../../common/dates';
import { invalid } from '../../common/http/errors';

/** The same as `paperNumberKey`, in SQL. */
const sameNumber = (column: unknown, key: string) =>
  sql`regexp_replace(regexp_replace(lower(${column}), '([0-9])[^a-z0-9]+(?=[0-9])', '\\1~', 'g'), '[^a-z0-9~]', '', 'g') = ${key}`;

/** Vendors start their numbers again every April, so only this financial year is compared. */
const thisYear = (column: unknown) =>
  sql`(${column} at time zone 'Asia/Kolkata')::date >= ${financialYearStart(todayIn())}::date`;

/** A bill typed in by hand: a real project, a sane due date, and not entered before. */
export async function checkNewBill(
  tx: Transaction,
  input: {
    readonly projectId?: string | null | undefined;
    readonly partyName: string;
    readonly billNumber?: string | null | undefined;
    readonly dueOn: string;
  },
): Promise<void> {
  assertNearDueDate(input.dueOn, 'dueOn');
  if (input.projectId) {
    const [project] = await tx
      .select({ id: projects.id })
      .from(projects)
      .where(eq(projects.id, input.projectId))
      .limit(1);
    if (!project) throw invalid('Pick a project from the list.', { projectId: 'Not found.' });
  }
  await assertNewBillNumber(tx, input.partyName, input.billNumber);
}

/**
 * One paper is paid once: the same bill number from the same vendor or crew, in the same
 * financial year, is refused.
 * A cancelled bill does not count, so a corrected bill can be entered again.
 */
export async function assertNewBillNumber(
  tx: Transaction,
  partyName: string,
  billNumber: string | null | undefined,
  field = 'billNumber',
): Promise<void> {
  const key = paperNumberKey(billNumber);
  if (!key) return;
  await lockNumber(tx, key);
  const [used] = await tx
    .select({ description: payables.description })
    .from(payables)
    .where(
      and(
        sql`lower(trim(${payables.partyName})) = ${partyName.trim().toLowerCase()}`,
        sameNumber(payables.billNumber, key),
        thisYear(payables.createdAt),
        ne(payables.status, 'cancelled'),
      ),
    )
    .limit(1);
  if (used) {
    throw invalid(`Bill ${billNumber} from ${partyName} is already recorded.`, {
      [field]: `Already recorded: ${used.description}.`,
    });
  }
}

/** The same for goods: the vendor's invoice number is on one goods receipt only. */
export async function assertNewVendorInvoice(
  tx: Transaction,
  vendor: { readonly id: string; readonly name: string },
  invoiceNumber: string | null | undefined,
): Promise<void> {
  const key = paperNumberKey(invoiceNumber);
  if (!key) return;
  await lockNumber(tx, key);
  const [used] = await tx
    .select({ number: goodsReceipts.number })
    .from(goodsReceipts)
    .innerJoin(purchaseOrders, eq(purchaseOrders.id, goodsReceipts.purchaseOrderId))
    .leftJoin(payables, eq(payables.id, goodsReceipts.payableId))
    .where(
      and(
        eq(purchaseOrders.vendorId, vendor.id),
        sameNumber(goodsReceipts.vendorInvoiceNumber, key),
        thisYear(goodsReceipts.createdAt),
        or(isNull(payables.id), ne(payables.status, 'cancelled')),
      ),
    )
    .limit(1);
  if (used) {
    throw invalid(`Invoice ${invoiceNumber} is already recorded on ${used.number}.`, {
      vendorInvoiceNumber: `Already on ${used.number}. For the rest of the same invoice, add "-2" to the number.`,
    });
  }
  await assertNewBillNumber(tx, vendor.name, invoiceNumber, 'vendorInvoiceNumber');
}

/** Two people saving the same paper at once take turns. */
const lockNumber = (tx: Transaction, key: string) =>
  tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`oneohm:bill-number:${key}`}))`);
