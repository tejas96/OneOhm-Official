import {
  type DatabaseExecutor,
  products,
  projectActivities,
  projectTasks,
  purchaseOrderLines,
  purchaseOrders,
  type Transaction,
} from '@oneohm/database';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { finishTask } from './task-completion';

/**
 * QA F17: store work done in Inventory finishes the project's matching store task, so the
 * task is not left open (or closed with made-up details). Only a task that is ready or
 * under way, and needs no approval, is finished; anything else is left to its people.
 */
export async function finishStoreTask(
  tx: Transaction,
  projectId: string,
  templateKey: 'purchase_order' | 'material_reservation',
  userId: string,
  doneBy: string,
): Promise<boolean> {
  const [task] = await tx
    .select()
    .from(projectTasks)
    .where(
      and(
        eq(projectTasks.projectId, projectId),
        eq(projectTasks.templateKey, templateKey),
        inArray(projectTasks.status, ['ready', 'in_progress', 'waiting']),
      ),
    )
    .limit(1);
  if (!task || task.approval) return false;
  await finishTask(tx, task, userId);
  await tx.insert(projectActivities).values({
    projectId,
    taskId: task.id,
    kind: 'material',
    message: `${task.title}: done by ${doneBy}.`,
    userId,
  });
  return true;
}

/** Whether a purchase order buys panels or an inverter (what the PO task is about). */
export async function buysPanelsOrInverter(
  db: DatabaseExecutor,
  purchaseOrderId: string,
): Promise<boolean> {
  const [row] = await db
    .select({ count: sql<number>`count(*)` })
    .from(purchaseOrderLines)
    .innerJoin(products, eq(products.id, purchaseOrderLines.productId))
    .where(
      and(
        eq(purchaseOrderLines.purchaseOrderId, purchaseOrderId),
        inArray(products.category, ['panel', 'inverter']),
      ),
    );
  return Number(row?.count ?? 0) > 0;
}

/**
 * QA F17: a purchase order number typed on the PO task must be one of the project's sent
 * orders, when it has any (an order bought outside OneOhm has none to check against).
 */
export async function purchaseOrderProblem(
  db: DatabaseExecutor,
  projectId: string,
  facts: Readonly<Record<string, string>>,
): Promise<Record<string, string>> {
  const typed = facts.purchase_order_number?.trim();
  if (!typed) return {};
  const orders = await db
    .select({ number: purchaseOrders.number })
    .from(purchaseOrders)
    .where(
      and(
        eq(purchaseOrders.projectId, projectId),
        inArray(purchaseOrders.status, ['sent', 'partly_received', 'received', 'closed']),
      ),
    );
  if (orders.length === 0) return {};
  if (orders.some((order) => order.number.toUpperCase() === typed.toUpperCase())) return {};
  return {
    purchase_order_number: `${typed} is not one of this project's purchase orders (${orders.map((order) => order.number).join(', ')}).`,
  };
}
