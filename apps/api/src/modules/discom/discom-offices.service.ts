import { Inject, Injectable } from '@nestjs/common';
import type { DiscomOffice, DiscomOfficeData } from '@oneohm/api-contracts';
import { discomOffices, discoms, properties } from '@oneohm/database';
import { asc, eq, inArray, sql } from 'drizzle-orm';
import { recordAudit } from '../../common/audit';
import { type Actor, assertCan, can } from '../../common/auth/actor';
import { invalid, notFound } from '../../common/http/errors';
import { officeRef } from '../../common/read-models/site-office';
import { DATABASE, type Database } from '../../config/core.module';

type OfficeRow = typeof discomOffices.$inferSelect;

/** The database index that keeps one office per division and sub-division of a DISCOM. */
const OFFICE_INDEX = 'discom_offices_name_unique';
const DUPLICATE = 'This DISCOM already has an office with that division and sub-division.';

/** Admin (Settings) and Liaisoning (DISCOM desk) keep the offices. */
const EDIT = ['settings.manage', 'discom.manage'] as const;
/** Who picks an office on a site, or reads one. */
const READ = [...EDIT, 'customers.manage', 'customers.view', 'surveys.perform'] as const;

function isDuplicate(error: unknown): boolean {
  for (const candidate of [error, (error as { cause?: unknown })?.cause]) {
    const pg = candidate as { code?: string; constraint_name?: string; constraint?: string };
    if (pg?.code === '23505' && (pg.constraint_name ?? pg.constraint) === OFFICE_INDEX) return true;
  }
  return false;
}

/**
 * Settings → DISCOMs → Offices (catalog spec §2): each DISCOM's circles, divisions and
 * sub-divisions with their in-charge people. In-charge names and mobiles go only to staff
 * who keep offices or work the DISCOM desk, never to customers.
 */
@Injectable()
export class DiscomOfficesService {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async list(actor: Actor, discomId: string, includeArchived: boolean): Promise<DiscomOffice[]> {
    assertCan(actor, ...READ);
    await this.discom(discomId);
    const rows = await this.db
      .select()
      .from(discomOffices)
      .where(eq(discomOffices.discomId, discomId))
      .orderBy(asc(discomOffices.circle), asc(discomOffices.division));
    const shown = includeArchived ? rows : rows.filter((row) => row.active);
    const sites = await this.siteCounts(shown.map((row) => row.id));
    return shown.map((row) => this.present(actor, row, sites.get(row.id) ?? 0));
  }

  async create(actor: Actor, discomId: string, input: DiscomOfficeData): Promise<DiscomOffice> {
    assertCan(actor, ...EDIT);
    await this.discom(discomId);
    const row = await this.saving(async () => {
      const [created] = await this.db
        .insert(discomOffices)
        .values({ discomId, ...this.values(input) })
        .returning();
      return created;
    });
    await recordAudit(this.db, actor.userId, 'discom_office.created', 'discom_office', row.id, {
      discomId,
      ...input,
    });
    return this.present(actor, row, 0);
  }

  async update(actor: Actor, id: string, input: DiscomOfficeData): Promise<DiscomOffice> {
    assertCan(actor, ...EDIT);
    const [before] = await this.db.select().from(discomOffices).where(eq(discomOffices.id, id));
    if (!before) throw notFound('That DISCOM office');
    const row = await this.saving(async () => {
      const [updated] = await this.db
        .update(discomOffices)
        .set({ ...this.values(input), updatedAt: new Date() })
        .where(eq(discomOffices.id, id))
        .returning();
      return updated;
    });
    const action =
      before.active === row.active
        ? 'discom_office.updated'
        : row.active
          ? 'discom_office.restored'
          : 'discom_office.archived';
    await recordAudit(this.db, actor.userId, action, 'discom_office', id, { ...input });
    const sites = await this.siteCounts([id]);
    return this.present(actor, row, sites.get(id) ?? 0);
  }

  private values(input: DiscomOfficeData) {
    return {
      circle: input.circle,
      division: input.division,
      subdivision: input.subdivision,
      circleInchargeName: input.circleInchargeName,
      circleInchargePhoneE164: input.circleInchargePhone,
      divisionInchargeName: input.divisionInchargeName,
      divisionInchargePhoneE164: input.divisionInchargePhone,
      address: input.address,
      active: input.active,
    };
  }

  /** Runs a write; a second office with the same division and sub-division is refused. */
  private async saving(write: () => Promise<OfficeRow | undefined>): Promise<OfficeRow> {
    try {
      const row = await write();
      if (!row) throw new Error('DISCOM office write returned nothing.');
      return row;
    } catch (error) {
      if (isDuplicate(error))
        throw invalid(DUPLICATE, { division: 'Already listed.', subdivision: 'Already listed.' });
      throw error;
    }
  }

  private async discom(id: string) {
    const [row] = await this.db.select({ id: discoms.id }).from(discoms).where(eq(discoms.id, id));
    if (!row) throw notFound('That DISCOM');
  }

  private async siteCounts(ids: readonly string[]): Promise<Map<string, number>> {
    if (ids.length === 0) return new Map();
    const rows = await this.db
      .select({ id: properties.discomOfficeId, count: sql<number>`count(*)::int` })
      .from(properties)
      .where(inArray(properties.discomOfficeId, [...ids]))
      .groupBy(properties.discomOfficeId);
    return new Map(rows.flatMap((row) => (row.id ? [[row.id, row.count] as const] : [])));
  }

  private present(actor: Actor, row: OfficeRow, sites: number): DiscomOffice {
    const people = can(actor, 'settings.manage') || can(actor, 'discom.manage');
    return {
      ...officeRef(row),
      discomId: row.discomId,
      circleInchargeName: people ? row.circleInchargeName : null,
      circleInchargePhone: people ? row.circleInchargePhoneE164 : null,
      divisionInchargeName: people ? row.divisionInchargeName : null,
      divisionInchargePhone: people ? row.divisionInchargePhoneE164 : null,
      address: row.address,
      sites,
    };
  }
}
