import {
  contractors,
  customerGroups,
  customers,
  type DatabaseExecutor,
  documents,
  leads,
  paymentPlans,
  products,
  projects,
  projectTasks,
  purchaseOrders,
  quotations,
  roles,
  users,
  vendors,
  workOrders,
} from '@oneohm/database';
import { inArray, type SQL } from 'drizzle-orm';
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core';

/** Where each kind of record keeps its name or number. */
const NAMED: Readonly<Record<string, { table: PgTable; id: PgColumn; name: PgColumn }>> = {
  contractor: { table: contractors, id: contractors.id, name: contractors.name },
  customer: { table: customers, id: customers.id, name: customers.name },
  customer_group: { table: customerGroups, id: customerGroups.id, name: customerGroups.name },
  document: { table: documents, id: documents.id, name: documents.name },
  lead: { table: leads, id: leads.id, name: leads.name },
  payment_plan: { table: paymentPlans, id: paymentPlans.id, name: paymentPlans.name },
  product: { table: products, id: products.id, name: products.name },
  project: { table: projects, id: projects.id, name: projects.code },
  purchase_order: { table: purchaseOrders, id: purchaseOrders.id, name: purchaseOrders.number },
  quotation: { table: quotations, id: quotations.id, name: quotations.number },
  role: { table: roles, id: roles.id, name: roles.name },
  task: { table: projectTasks, id: projectTasks.id, name: projectTasks.title },
  user: { table: users, id: users.id, name: users.fullName },
  vendor: { table: vendors, id: vendors.id, name: vendors.name },
  work_order: { table: workOrders, id: workOrders.id, name: workOrders.number },
};

const UUID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i;

/** The names of the records a page of the activity log is about, by record id. */
export async function recordNames(
  db: DatabaseExecutor,
  entries: readonly { readonly entity: string; readonly entityId: string }[],
): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  await Promise.all(
    Object.entries(NAMED).map(async ([entity, { table, id, name }]) => {
      const ids = entries
        .filter((entry) => entry.entity === entity && UUID.test(entry.entityId))
        .map((entry) => entry.entityId);
      if (ids.length === 0) return;
      const found: SQL = inArray(id, [...new Set(ids)]);
      const rows = await db.select({ id, name }).from(table).where(found);
      for (const row of rows) if (row.name) names.set(String(row.id), String(row.name));
    }),
  );
  return names;
}
