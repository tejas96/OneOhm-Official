import { Inject, Injectable } from '@nestjs/common';
import type { Payable, PayablePayment, PayableReview } from '@oneohm/api-contracts';
import {
  applyVendorAdvances,
  goodsReceipts,
  payables,
  postPayableApproved,
} from '@oneohm/database';
import { type BillCostKind, billTds } from '@oneohm/domain';
import { formatInr } from '@oneohm/shared';
import { and, eq } from 'drizzle-orm';
import { recordAudit } from '../../common/audit';
import type { Actor } from '../../common/auth/actor';
import { conflict, notFound } from '../../common/http/errors';
import { approvingOwn } from '../../common/own-approval';
import { DATABASE, type Database } from '../../config/core.module';
import { assertBillWithinLimit } from '../business-settings/approval-limit';
import { cancelBill } from './bill-cancel';
import { checkNewBill } from './bill-checks';
import { type ManualPayment, recordManualPayment } from './payable-manual-payment';
import { listBillPayments, undoBillPayment } from './payable-payment-undo';
import { type BillFilter, listBills, readBill } from './payable-read';
import { assertTdsHere } from './payable-tds-guard';
import { assertPanForTds } from './payee-pan-check';

export interface NewPayable {
  projectId?: string | null | undefined;
  party: 'vendor' | 'contractor';
  partyName: string;
  description: string;
  billNumber?: string | null | undefined;
  amountPaise: number;
  dueOn: string;
  /** TDS to hold, in basis points; worked out on the whole amount (no GST known). */
  tdsBp?: number | undefined;
  costKind?: BillCostKind | undefined;
}

/**
 * Bills owed to vendors and contractor crews (PRD 3.11, 3.13). A bill is approved before
 * it is paid; approval books the cost, payment reduces the bank or cash it came from.
 */
@Injectable()
export class PayablesService {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  list(status: BillFilter): Promise<Payable[]> {
    return listBills(this.db, status);
  }

  get(id: string): Promise<Payable> {
    return readBill(this.db, id);
  }

  async create(actor: Actor, input: NewPayable): Promise<Payable> {
    const id = await this.db.transaction(async (tx) => {
      await checkNewBill(tx, input);
      const [row] = await tx
        .insert(payables)
        .values({
          projectId: input.projectId ?? null,
          party: input.party,
          partyName: input.partyName,
          description: input.description,
          billNumber: input.billNumber ?? null,
          amountPaise: input.amountPaise,
          dueOn: input.dueOn,
          createdByUserId: actor.userId,
          costKind: input.costKind ?? 'work',
          tdsBp: input.tdsBp ?? 0,
          tdsPaise: billTds({
            amountPaise: input.amountPaise,
            gstPaise: 0,
            tdsBp: input.tdsBp ?? 0,
          }),
        })
        .returning({ id: payables.id });
      if (!row) throw new Error('Payable insert returned nothing.');
      await recordAudit(tx, actor.userId, 'payable.created', 'payable', row.id, {
        amountPaise: input.amountPaise,
        party: input.party,
      });
      return row.id;
    });
    return this.get(id);
  }

  /**
   * Before approval, finance enters the vendor's invoice total (checked against the
   * order) and the TDS rate. TDS is fixed once the bill is approved and booked.
   */
  async review(actor: Actor, id: string, input: PayableReview): Promise<Payable> {
    await this.db.transaction(async (tx) => {
      const [bill] = await tx.select().from(payables).where(eq(payables.id, id)).for('update');
      if (!bill) throw notFound('That bill');
      if (bill.status !== 'pending') {
        throw conflict('Invoice and TDS can be changed only before the bill is approved.');
      }
      if (input.tdsBp > 0) await assertTdsHere(tx, bill);
      await assertPanForTds(tx, id, input.tdsBp);
      const tdsPaise = billTds({
        amountPaise: bill.amountPaise,
        gstPaise: bill.gstPaise,
        tdsBp: input.tdsBp,
      });
      await tx
        .update(payables)
        .set({
          vendorInvoicePaise: input.vendorInvoicePaise,
          tdsBp: input.tdsBp,
          tdsPaise,
          updatedAt: new Date(),
        })
        .where(eq(payables.id, id));
      await recordAudit(tx, actor.userId, 'payable.reviewed', 'payable', id, {
        vendorInvoicePaise: input.vendorInvoicePaise,
        tdsBp: input.tdsBp,
        tdsPaise,
      });
    });
    return this.get(id);
  }

  async approve(actor: Actor, id: string): Promise<Payable> {
    await assertBillWithinLimit(this.db, actor, id);
    await this.db.transaction(async (tx) => {
      const [bill] = await tx
        .select({ createdBy: payables.createdByUserId })
        .from(payables)
        .where(eq(payables.id, id))
        .limit(1);
      const own = await approvingOwn(
        tx,
        actor,
        bill?.createdBy ?? null,
        'finance.approve_payments',
        'Someone else approves a bill you entered. It is waiting with them.',
      );
      const [updated] = await tx
        .update(payables)
        .set({
          status: 'approved',
          approvedByUserId: actor.userId,
          approvedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(and(eq(payables.id, id), eq(payables.status, 'pending')))
        .returning({ amount: payables.amountPaise });
      if (!updated) throw await this.notPending(id, 'approved');
      await postPayableApproved(tx, id, actor.userId);
      // A vendor bill from a goods receipt: advances paid on that order come off it.
      const [receipt] = await tx
        .select({ orderId: goodsReceipts.purchaseOrderId })
        .from(goodsReceipts)
        .where(eq(goodsReceipts.payableId, id))
        .limit(1);
      if (receipt) await applyVendorAdvances(tx, receipt.orderId, actor.userId);
      await recordAudit(tx, actor.userId, 'payable.approved', 'payable', id, {
        amountPaise: updated.amount,
        ...(own ? { selfApproved: true, reason: 'only_approver' } : {}),
      });
    });
    return this.get(id);
  }

  /** A wrong or double bill, taken back with a reason (see `cancelBill`). */
  async cancel(actor: Actor, id: string, reason: string): Promise<Payable> {
    await this.db.transaction((tx) => cancelBill(tx, actor, id, reason));
    return this.get(id);
  }

  /** Records a payment made outside OneOhm: all that is left, or a part of it. */
  async pay(actor: Actor, id: string, input: ManualPayment): Promise<Payable> {
    await this.db.transaction((tx) => recordManualPayment(tx, actor, id, input));
    return this.get(id);
  }

  /** The payments made on a bill, with whether the caller may undo each. */
  payments(actor: Actor, id: string): Promise<PayablePayment[]> {
    return listBillPayments(this.db, actor, id);
  }

  /** Undoes a payment recorded by hand (see `undoBillPayment`). */
  async undoPayment(actor: Actor, id: string, paymentId: string, reason: string): Promise<Payable> {
    await this.db.transaction((tx) => undoBillPayment(tx, actor, id, paymentId, reason));
    return this.get(id);
  }

  private async notPending(id: string, action: 'approved' | 'paid') {
    const [row] = await this.db
      .select({ status: payables.status, amount: payables.amountPaise })
      .from(payables)
      .where(eq(payables.id, id))
      .limit(1);
    if (!row) return notFound('That bill');
    if (row.status === 'cancelled') return conflict('This bill was cancelled.', 'cancelled');
    if (action === 'paid' && row.status === 'pending') {
      return conflict(`This ${formatInr(row.amount)} bill needs approval before it is paid.`);
    }
    return conflict(`This bill is already ${row.status}.`);
  }
}
