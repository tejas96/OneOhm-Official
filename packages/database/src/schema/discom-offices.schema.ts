import { sql } from 'drizzle-orm';
import { boolean, index, pgTable, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { discoms } from './catalog.schema';
import { createdAt, primaryId, updatedAt } from './columns';

/**
 * A DISCOM's own offices (circle → division → sub-division). Liaisoning works office by
 * office; a customer site may name its office. In-charge names and mobiles are for staff
 * with DISCOM desk access only, never sent to customers.
 */
export const discomOffices = pgTable(
  'discom_offices',
  {
    id: primaryId(),
    discomId: uuid('discom_id')
      .notNull()
      .references(() => discoms.id),
    circle: text('circle').notNull(),
    division: text('division').notNull(),
    subdivision: text('subdivision'),
    circleInchargeName: text('circle_incharge_name'),
    circleInchargePhoneE164: text('circle_incharge_phone_e164'),
    divisionInchargeName: text('division_incharge_name'),
    divisionInchargePhoneE164: text('division_incharge_phone_e164'),
    address: text('address'),
    active: boolean('active').notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    /** One office per division and sub-division of a DISCOM, case ignored. */
    uniqueIndex('discom_offices_name_unique').on(
      table.discomId,
      sql`lower(${table.division})`,
      sql`lower(coalesce(${table.subdivision}, ''))`,
    ),
    index('discom_offices_discom_idx').on(table.discomId),
  ],
);
