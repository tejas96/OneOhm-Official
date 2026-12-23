import { Inject, Injectable } from '@nestjs/common';
import {
  customerInvoices,
  notify,
  paymentLinks,
  postProjectCancelled,
  projectActivities,
  projectChanges,
  projects,
  projectTasks,
  purchaseRequests,
  quotations,
  type Transaction,
  workOrders,
} from '@oneohm/database';
import { and, eq, inArray, isNotNull, ne } from 'drizzle-orm';
import { recordAudit } from '../../common/audit';
import type { Actor } from '../../common/auth/actor';
import { conflict, notFound } from '../../common/http/errors';
import { DATABASE, type Database } from '../../config/core.module';
import { releaseReserved } from '../inventory/release-reserved';
import { closeOpenLinks } from '../online-payments/close-links';
import { PAYMENT_GATEWAY, type PaymentGateway } from '../online-payments/gateway';
import { withdrawChange } from '../project-changes/change-withdraw';
import { cancelAllAsks } from '../send-to-customer/send-cancel-all';
import { assertNotCancelled } from './project-open';

type ProjectRow = typeof projects.$inferSelect;

/** Only work in progress is cancelled: a running plant or a closed project is not. */
function assertCancellable(project: Pick<ProjectRow, 'code' | 'status'>): void {
  if (project.status === 'active') return;
  if (project.status === 'cancelled')
    throw conflict(`${project.code} is already cancelled.`, 'project_cancelled');
  throw conflict(
    `${project.code} is finished: its plant is running. Only a project in progress can be cancelled.`,
    'project_finished',
  );
}

/**
 * The customer steps back (QA A-40). The project keeps its history, but nobody works on it
 * and nothing is owed: the tasks leave everyone's lists, the customer's open requests and
 * visits close, reserved material goes back on the shelf, open change and purchase requests
 * close, and dues are taken back. Money already received stays on record, ready to refund.
 * A tax invoice or a contractor's open order is a promise to someone else, so a person closes
 * that first.
 */
@Injectable()
export class ProjectCancelService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway,
  ) {}

  async cancel(actor: Actor, projectId: string, reason: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      const [project] = await tx
        .select()
        .from(projects)
        .where(eq(projects.id, projectId))
        .for('update');
      if (!project) throw notFound('That project');
      assertCancellable(project);
      await assertNothingPromised(tx, projectId);
      await closeOpenRequests(tx, actor, project, reason);
      await releaseReserved(tx, projectId, actor.userId);
      await cancelAllAsks(tx, { projectId }, actor.userId, 'project cancelled');
      await postProjectCancelled(tx, project, actor.userId);
      await tx
        .update(projects)
        .set({ status: 'cancelled', updatedAt: new Date() })
        .where(eq(projects.id, projectId));
      await tx.insert(projectActivities).values({
        projectId,
        kind: 'cancelled',
        message: `Project cancelled: ${reason}`,
        userId: actor.userId,
      });
      await recordAudit(tx, actor.userId, 'project.cancelled', 'project', projectId, { reason });
      await tellTeam(tx, actor, project, reason);
    });
    await this.closeLinks(projectId);
  }

  /** A payment cannot be recorded towards something nobody owes any more. */
  assertTakesMoney(projectId: string): Promise<void> {
    return assertNotCancelled(this.db, projectId);
  }

  /** After the save: the gateway is another company's server. A late payment is kept as credit. */
  private async closeLinks(projectId: string): Promise<void> {
    const open = await this.db
      .selectDistinct({ milestoneId: paymentLinks.milestoneId })
      .from(paymentLinks)
      .where(
        and(
          eq(paymentLinks.projectId, projectId),
          inArray(paymentLinks.status, ['created', 'partly_paid']),
        ),
      );
    for (const { milestoneId } of open) await closeOpenLinks(this.db, this.gateway, milestoneId);
  }
}

async function assertNothingPromised(tx: Transaction, projectId: string): Promise<void> {
  const [invoice] = await tx
    .select({ number: customerInvoices.number })
    .from(customerInvoices)
    .where(and(eq(customerInvoices.projectId, projectId), ne(customerInvoices.status, 'cancelled')))
    .limit(1);
  if (invoice)
    throw conflict(
      `Tax invoice ${invoice.number} is issued for this project. Cancel the invoice first, then the project.`,
      'invoice_issued',
    );
  const [order] = await tx
    .select({ number: workOrders.number })
    .from(workOrders)
    .where(
      and(eq(workOrders.projectId, projectId), inArray(workOrders.status, ['open', 'in_progress'])),
    )
    .limit(1);
  if (order)
    throw conflict(
      `Work order ${order.number} is still open with a contractor. Close or cancel it first, then the project.`,
      'work_order_open',
    );
}

/** Scope changes, the survey's new price and requests for material nobody needs any more. */
async function closeOpenRequests(
  tx: Transaction,
  actor: Actor,
  project: ProjectRow,
  reason: string,
): Promise<void> {
  const changes = await tx
    .select()
    .from(projectChanges)
    .where(
      and(
        eq(projectChanges.projectId, project.id),
        inArray(projectChanges.status, ['raised', 'approved']),
      ),
    );
  for (const change of changes)
    await withdrawChange(tx, actor.userId, change, 'the project was cancelled');
  if (project.revisionQuotationId)
    await tx
      .update(quotations)
      .set({
        status: 'rejected',
        rejectedAt: new Date(),
        rejectionReason: `Project cancelled: ${reason}`,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(quotations.id, project.revisionQuotationId),
          inArray(quotations.status, ['draft', 'sent']),
        ),
      );
  await tx
    .update(purchaseRequests)
    .set({
      status: 'cancelled',
      decisionNote: `${project.code} was cancelled.`,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(purchaseRequests.projectId, project.id),
        inArray(purchaseRequests.status, ['pending', 'approved']),
      ),
    );
}

/** Everyone who had work on it, and its manager, hears it once. */
async function tellTeam(tx: Transaction, actor: Actor, project: ProjectRow, reason: string) {
  const holders = await tx
    .selectDistinct({ id: projectTasks.assigneeUserId })
    .from(projectTasks)
    .where(
      and(
        eq(projectTasks.projectId, project.id),
        ne(projectTasks.status, 'completed'),
        isNotNull(projectTasks.assigneeUserId),
      ),
    );
  const people = new Set([...holders.map((row) => row.id), project.managerUserId]);
  people.delete(actor.userId);
  for (const userId of people) {
    if (!userId) continue;
    await notify(
      tx,
      { userId },
      {
        kind: 'project_cancelled',
        title: `${project.code} is cancelled`,
        body: `${actor.fullName} cancelled ${project.name}: ${reason}. Your tasks on it are closed.`,
        subject: { type: 'project', id: project.id, projectId: project.id },
        dedupeKey: `project_cancelled:${project.id}:${userId}`,
      },
    );
  }
}
