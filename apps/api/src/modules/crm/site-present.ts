import type { Property } from '@oneohm/api-contracts';
import type { DatabaseExecutor, properties } from '@oneohm/database';
import { officeRef, officesById } from '../../common/read-models/site-office';

type PropertyRow = typeof properties.$inferSelect;

/** A site as staff screens read it, with its DISCOM office (no in-charge people). */
export async function presentSites(
  db: DatabaseExecutor,
  rows: readonly PropertyRow[],
): Promise<Property[]> {
  const offices = await officesById(
    db,
    rows.map((row) => row.discomOfficeId),
  );
  return rows.map((row) => {
    const {
      createdAt: _c,
      updatedAt: _u,
      version: _v,
      locationAccuracyM: _a,
      locatedByUserId: _b,
      locatedAt,
      previousLatitude,
      previousLongitude,
      ...rest
    } = row;
    const office = row.discomOfficeId ? offices.get(row.discomOfficeId) : undefined;
    return {
      ...rest,
      discomOffice: office ? officeRef(office) : null,
      locatedAt: locatedAt ? locatedAt.toISOString() : null,
      hasPreviousLocation: previousLatitude !== null && previousLongitude !== null,
    };
  });
}

/** One site, as `presentSites`. */
export async function presentSite(db: DatabaseExecutor, row: PropertyRow): Promise<Property> {
  const [site] = await presentSites(db, [row]);
  if (!site) throw new Error('Site present returned nothing.');
  return site;
}
