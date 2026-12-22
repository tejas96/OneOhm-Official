import { type Database, jobRuns, outbox } from '@oneohm/database';
import { DrizzleQueryError } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { failPendingDelivery } from './fail-delivery';

/** One pending row; every other read finds nothing. Writes are kept with their table. */
function fakeDb() {
  const writes: { table: unknown; values: Record<string, unknown> }[] = [];
  const query = (rows: unknown[]) => {
    const q = {
      from: () => q,
      innerJoin: () => q,
      leftJoin: () => q,
      where: () => q,
      limit: () => q,
      returning: () => q,
      // biome-ignore lint/suspicious/noThenProperty: a drizzle query is awaited as is.
      then: (done: (rows: unknown[]) => unknown) => Promise.resolve(rows).then(done),
    };
    return q;
  };
  const keep = (table: unknown) => (values: Record<string, unknown>) => {
    writes.push({ table, values });
    return query([{ id: 'r1' }]);
  };
  const db = {
    select: () => query([]),
    update: (table: unknown) => ({ set: keep(table) }),
    insert: (table: unknown) => ({ values: keep(table) }),
    transaction: async (run: (tx: unknown) => Promise<unknown>) => run(db),
  };
  return { writes, db: db as unknown as Database };
}

describe('a message given up on after its retries', () => {
  it('keeps the reason without the values of a failed query', async () => {
    const { db, writes } = fakeDb();
    const error = new DrizzleQueryError('select $1', ['Asha\nPatil', '+919800000000']);
    await failPendingDelivery(db, 'r1', `Gave up after 8 attempts: ${error.message}`);
    const kept = 'Gave up after 8 attempts: Failed query: select $1\nparams: [redacted]';
    expect(writes).toMatchObject([
      { table: outbox, values: { status: 'failed', lastError: kept } },
      { table: jobRuns, values: { status: 'failed', error: kept } },
    ]);
  });
});
