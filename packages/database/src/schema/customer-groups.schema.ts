import { sql } from 'drizzle-orm';
import { boolean, pgEnum, pgTable, text, uniqueIndex } from 'drizzle-orm/pg-core';
import { createdAt, primaryId, updatedAt } from './columns';

/** A named group of customers (e.g. a housing society or Gharkul scheme); one per customer. */
export const customerGroups = pgTable(
  'customer_groups',
  {
    id: primaryId(),
    name: text('name').notNull(),
    note: text('note'),
    active: boolean('active').notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [uniqueIndex('customer_groups_name_unique').on(sql`lower(${table.name})`)],
);

/** How keen a lead is, as sales judge it. */
export const leadTemperatureEnum = pgEnum('lead_temperature', ['hot', 'warm', 'cold']);
