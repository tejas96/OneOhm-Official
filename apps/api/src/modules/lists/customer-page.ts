import type { CustomerPage } from '@oneohm/api-contracts';
import {
  customerGroups,
  customers,
  type DatabaseExecutor,
  projects,
  properties,
} from '@oneohm/database';
import { and, asc, eq, sql } from 'drizzle-orm';
import { offsetOf, pageFrom, searchWords } from '../../common/paging';
import { matchWords } from '../../common/search-match';
import { customersInGroup } from '../crm/customer-group-read';

/** One page of customers by name, each with its group and how many sites and projects. */
export async function customerPage(
  db: DatabaseExecutor,
  query: {
    q?: string | undefined;
    groupId?: string | undefined;
    limit: number;
    cursor?: string | undefined;
  },
): Promise<CustomerPage> {
  const where = and(
    matchWords(searchWords(query.q), {
      text: [customers.name, customers.email],
      phones: [customers.phoneE164],
    }),
    query.groupId ? customersInGroup(query.groupId) : undefined,
  );
  const offset = offsetOf(query);
  const [rows, [count]] = await Promise.all([
    db
      .select({
        customer: customers,
        group: { id: customerGroups.id, name: customerGroups.name, active: customerGroups.active },
        // Qualified by hand: a one-table select names its columns without their table.
        propertyCount: sql<number>`(select count(*) from ${properties} where ${properties}.customer_id = ${customers}.id)::int`,
        projectCount: sql<number>`(select count(*) from ${projects} where ${projects}.customer_id = ${customers}.id)::int`,
      })
      .from(customers)
      .leftJoin(customerGroups, eq(customerGroups.id, customers.groupId))
      .where(where)
      .orderBy(asc(customers.name), asc(customers.id))
      .limit(query.limit)
      .offset(offset),
    db.select({ total: sql<number>`count(*)::int` }).from(customers).where(where),
  ]);
  const items = rows.map(({ customer, group, propertyCount, projectCount }) => ({
    id: customer.id,
    kind: customer.kind,
    name: customer.name,
    phone: customer.phoneE164,
    email: customer.email,
    gstin: customer.gstin,
    createdAt: customer.createdAt.toISOString(),
    propertyCount,
    projectCount,
    group,
  }));
  return pageFrom(items, count?.total ?? 0, offset, query.limit);
}
