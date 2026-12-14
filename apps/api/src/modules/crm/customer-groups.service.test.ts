import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Actor } from '../../common/auth/actor';

vi.mock('../../common/audit', () => ({ recordAudit: async () => undefined }));
const named = vi.fn();
vi.mock('./customer-group-rules', async (original) => ({
  ...(await original<typeof import('./customer-group-rules')>()),
  groupNamed: (...args: unknown[]) => named(...args),
}));

import { CustomerGroupsService } from './customer-groups.service';

const actorWith = (capabilities: string[]) =>
  ({ userId: 'u1', capabilities: new Set(capabilities) }) as unknown as Actor;

const GHARKUL = { id: 'g1', name: 'Gharkul', note: null, active: true };

/** A database that finds `rows` for any select, and records inserts. */
const fakeDb = (rows: unknown[]) => {
  const inserted: unknown[] = [];
  // `limit` answers the group rows; awaiting `where` itself answers the customer count.
  const chain = {
    from: () => chain,
    where: () => Object.assign(Promise.resolve([{ count: 3 }]), { limit: async () => rows }),
  };

  const tx = {
    insert: () => ({
      values: (value: unknown) => {
        inserted.push(value);
        return { returning: async () => [{ id: 'g2' }] };
      },
    }),
  };
  return {
    inserted,
    select: () => chain,
    transaction: async (run: (tx: unknown) => Promise<unknown>) => run(tx),
  };
};

describe('CustomerGroupsService', () => {
  beforeEach(() => named.mockReset());

  it('refuses a name already used, whatever the case (Settings)', async () => {
    named.mockResolvedValue(GHARKUL);
    const service = new CustomerGroupsService(fakeDb([GHARKUL]) as never);
    await expect(
      service.create(actorWith(['settings.manage']), { name: 'gharkul' }),
    ).rejects.toMatchObject({ status: 400, message: 'A group named "Gharkul" already exists.' });
  });

  it('answers the existing group to a picker that types its name again', async () => {
    named.mockResolvedValue(GHARKUL);
    const db = fakeDb([GHARKUL]);
    const service = new CustomerGroupsService(db as never);
    const group = await service.create(actorWith(['customers.manage']), {
      name: 'GHARKUL',
      reuse: true,
    });
    expect(group).toMatchObject({ id: 'g1', name: 'Gharkul', customerCount: 3 });
    expect(db.inserted).toHaveLength(0);
  });

  it('does not reuse an archived group from a picker', async () => {
    named.mockResolvedValue({ ...GHARKUL, active: false });
    const service = new CustomerGroupsService(fakeDb([]) as never);
    await expect(
      service.create(actorWith(['customers.manage']), { name: 'Gharkul', reuse: true }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('saves a new name tidied', async () => {
    named.mockResolvedValue(undefined);
    const db = fakeDb([{ ...GHARKUL, id: 'g2', name: 'Sai Nagar' }]);
    const service = new CustomerGroupsService(db as never);
    await service.create(actorWith(['customers.manage']), { name: ' Sai   Nagar ' });
    expect(db.inserted).toEqual([{ name: 'Sai Nagar', note: null }]);
  });

  it('lets only customer managers and admins change groups', async () => {
    const service = new CustomerGroupsService(fakeDb([]) as never);
    await expect(
      service.create(actorWith(['customers.view']), { name: 'Sai Nagar' }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it('will not merge a group into itself', async () => {
    const service = new CustomerGroupsService(fakeDb([GHARKUL]) as never);
    await expect(service.merge(actorWith(['settings.manage']), 'g1', 'g1')).rejects.toMatchObject({
      status: 400,
    });
  });
});
