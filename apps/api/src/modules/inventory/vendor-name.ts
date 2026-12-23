import { type DatabaseExecutor, vendors } from '@oneohm/database';
import { and, ne, sql } from 'drizzle-orm';
import { conflict } from '../../common/http/errors';

/** Two shops can share a name, so this only asks: the person can save it anyway. */
export async function assertNewVendorName(
  db: DatabaseExecutor,
  name: string,
  exceptId?: string,
): Promise<void> {
  const [same] = await db
    .select({ name: vendors.name, phone: vendors.phoneE164 })
    .from(vendors)
    .where(
      and(
        sql`regexp_replace(lower(trim(${vendors.name})), '\\s+', ' ', 'g') = ${name.trim().toLowerCase().replace(/\s+/g, ' ')}`,
        exceptId ? ne(vendors.id, exceptId) : undefined,
      ),
    )
    .limit(1);
  if (!same) return;
  throw conflict(
    `You already have a vendor called ${same.name}${same.phone ? ` (${same.phone})` : ''}. Is this another one?`,
    'same_name',
  );
}
