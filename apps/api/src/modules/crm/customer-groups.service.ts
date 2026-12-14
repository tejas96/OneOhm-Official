import { Inject, Injectable } from '@nestjs/common';
import type {
  CreateCustomerGroup,
  CustomerGroup,
  UpdateCustomerGroup,
} from '@oneohm/api-contracts';
import { customerGroups, customers } from '@oneohm/database';
import { asc, eq, sql } from 'drizzle-orm';
import { recordAudit } from '../../common/audit';
import { type Actor, assertCan } from '../../common/auth/actor';
import { invalid, notFound } from '../../common/http/errors';
import { definedOnly } from '../../common/patch';
import { DATABASE, type Database } from '../../config/core.module';
import { groupNameClash, groupNamed, nameTaken, tidyGroupName } from './customer-group-rules';

/** Who may add, rename, merge and archive groups: customer managers and admins. */
const MANAGE = ['customers.manage', 'settings.manage'] as const;
/** Who may read the list: anyone who sees customers or leads (pickers and filters). */
const VIEW = [
  ...MANAGE,
  'customers.view',
  'leads.view_all',
  'leads.view_own',
  'leads.manage',
] as const;

/** Groups of customers, such as a housing society or a Gharkul scheme (one per customer). */
@Injectable()
export class CustomerGroupsService {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async list(actor: Actor): Promise<CustomerGroup[]> {
    assertCan(actor, ...VIEW);
    const rows = await this.db
      .select({
        id: customerGroups.id,
        name: customerGroups.name,
        note: customerGroups.note,
        active: customerGroups.active,
        customerCount: sql<number>`(select count(*) from ${customers} where ${customers}.group_id = ${customerGroups}.id)::int`,
      })
      .from(customerGroups)
      .orderBy(asc(sql`lower(${customerGroups.name})`));
    return rows;
  }

  async create(actor: Actor, input: CreateCustomerGroup): Promise<CustomerGroup> {
    assertCan(actor, ...MANAGE);
    const name = tidyGroupName(input.name);
    const existing = await groupNamed(this.db, name);
    if (existing) {
      // From a picker, the group already named this is the one meant, unless archived.
      if (input.reuse && existing.active) return this.one(existing.id);
      throw nameTaken(existing);
    }
    const id = await this.saving(() =>
      this.db.transaction(async (tx) => {
        const [row] = await tx
          .insert(customerGroups)
          .values({ name, note: input.note ?? null })
          .returning({ id: customerGroups.id });
        if (!row) throw new Error('Group insert returned nothing.');
        await recordAudit(tx, actor.userId, 'customer_group.created', 'customer_group', row.id, {
          name,
        });
        return row.id;
      }),
    );
    return this.one(id);
  }

  async update(actor: Actor, id: string, patch: UpdateCustomerGroup): Promise<CustomerGroup> {
    assertCan(actor, ...MANAGE);
    const current = await this.row(id);
    const name = patch.name === undefined ? undefined : tidyGroupName(patch.name);
    if (name !== undefined) {
      const other = await groupNamed(this.db, name, id);
      if (other) throw nameTaken(other);
    }
    const changes = definedOnly({ name, note: patch.note, active: patch.active });
    if (Object.keys(changes).length === 0) return this.one(id);
    await this.saving(() =>
      this.db.transaction(async (tx) => {
        await tx
          .update(customerGroups)
          .set({ ...changes, updatedAt: new Date() })
          .where(eq(customerGroups.id, id));
        await recordAudit(tx, actor.userId, 'customer_group.updated', 'customer_group', id, {
          before: { name: current.name, note: current.note, active: current.active },
          after: changes,
        });
      }),
    );
    return this.one(id);
  }

  /** Every customer of `id` moves into `intoId`; `id` is archived, its name kept. */
  async merge(actor: Actor, id: string, intoId: string): Promise<CustomerGroup> {
    assertCan(actor, ...MANAGE);
    if (id === intoId)
      throw invalid('Pick another group to merge into.', { intoId: 'Same group.' });
    const [from, into] = await Promise.all([this.row(id), this.row(intoId)]);
    if (!into.active) {
      throw invalid(`"${into.name}" is archived. Bring it back first.`, { intoId: 'Archived.' });
    }
    await this.db.transaction(async (tx) => {
      const moved = await tx
        .update(customers)
        .set({ groupId: intoId, updatedAt: new Date() })
        .where(eq(customers.groupId, id))
        .returning({ id: customers.id });
      await tx
        .update(customerGroups)
        .set({ active: false, updatedAt: new Date() })
        .where(eq(customerGroups.id, id));
      await recordAudit(tx, actor.userId, 'customer_group.merged', 'customer_group', id, {
        from: from.name,
        into: into.name,
        intoId,
        customers: moved.length,
      });
    });
    return this.one(intoId);
  }

  private async row(id: string) {
    const [row] = await this.db
      .select()
      .from(customerGroups)
      .where(eq(customerGroups.id, id))
      .limit(1);
    if (!row) throw notFound('That group');
    return row;
  }

  private async one(id: string): Promise<CustomerGroup> {
    const row = await this.row(id);
    const [count] = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(customers)
      .where(eq(customers.groupId, id));
    return {
      id: row.id,
      name: row.name,
      note: row.note,
      active: row.active,
      customerCount: count?.count ?? 0,
    };
  }

  private async saving<T>(save: () => Promise<T>): Promise<T> {
    try {
      return await save();
    } catch (error) {
      throw groupNameClash(error) ?? error;
    }
  }
}
