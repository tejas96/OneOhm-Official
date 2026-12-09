import type { CustomerGroupRef } from '@oneohm/api-contracts';
import { customerGroups, customers, type DatabaseExecutor, leads } from '@oneohm/database';
import { eq, inArray, type SQL } from 'drizzle-orm';

/** Each customer's group (id, name, active), keyed by customer id; none for those not in one. */
export async function groupsOfCustomers(
  db: DatabaseExecutor,
  customerIds: readonly (string | null)[],
): Promise<Map<string, CustomerGroupRef>> {
  const ids = [...new Set(customerIds.filter((id): id is string => id !== null))];
  if (ids.length === 0) return new Map();
  const rows = await db
    .select({
      customerId: customers.id,
      id: customerGroups.id,
      name: customerGroups.name,
      active: customerGroups.active,
    })
    .from(customers)
    .innerJoin(customerGroups, eq(customerGroups.id, customers.groupId))
    .where(inArray(customers.id, ids));
  return new Map(rows.map(({ customerId, ...group }) => [customerId, group]));
}

/** Leads whose linked customer is in the group. */
export function leadsInGroup(db: DatabaseExecutor, groupId: string): SQL {
  return inArray(
    leads.customerId,
    db.select({ id: customers.id }).from(customers).where(eq(customers.groupId, groupId)),
  );
}

/** Customers in the group. */
export const customersInGroup = (groupId: string): SQL => eq(customers.groupId, groupId);
