import { type DatabaseExecutor, projects, properties } from '@oneohm/database';
import type { PlaceHint } from '@oneohm/domain';
import { eq } from 'drizzle-orm';
import { notFound } from '../../../common/http/errors';

/** The pincode and city of the home a project is on (for "lives near the site"). */
export async function siteOfProject(db: DatabaseExecutor, projectId: string): Promise<PlaceHint> {
  const [site] = await db
    .select({ pincode: properties.pincode, city: properties.city })
    .from(projects)
    .innerJoin(properties, eq(properties.id, projects.propertyId))
    .where(eq(projects.id, projectId))
    .limit(1);
  if (!site) throw notFound('That project');
  return site;
}
