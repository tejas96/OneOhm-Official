import { sql } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDatabaseConnection, type DatabaseConnection } from './client';
import { fakePostgres } from './client-test-kit';

let server: Awaited<ReturnType<typeof fakePostgres>>;
let connection: DatabaseConnection;
const log = vi.spyOn(console, 'error');

beforeEach(async () => {
  log.mockReset().mockImplementation(() => undefined);
  server = await fakePostgres();
  // One connection only: a dead one that stays in the pool would block the next query.
  connection = createDatabaseConnection(server.url, { max: 1 });
});

afterEach(async () => {
  await connection.close();
  await server.close();
});

const query = () => connection.db.execute(sql`select 1`);
/** Runs `work`, and restarts the database while its query with this text is still running. */
async function restartDuring(text: string, work: () => Promise<unknown>) {
  server.hold(text);
  const failed = expect(work()).rejects.toThrow('Failed query');
  await vi.waitFor(() => expect(server.held()).toBe(1));
  server.restart();
  await failed;
}
const lossIsLogged = () => vi.waitFor(() => expect(log).toHaveBeenCalled());

// An `error` event nobody listens to stops the process; here vitest fails the run with it.
describe('when the database closes its connections', () => {
  it('logs the loss of an idle connection, without connection details', async () => {
    await query();
    server.restart();
    await lossIsLogged();
    expect(log.mock.calls).toEqual([
      ['Database connection lost: terminating connection due to administrator command (57P01)'],
    ]);
  });

  it('opens a new connection for the next query', async () => {
    await query();
    server.restart();
    await lossIsLogged();
    await expect(query()).resolves.toBeDefined();
    expect(server.connections()).toBe(2);
  });

  it('fails the running query as a normal error, and works again after', async () => {
    await restartDuring('select 2', () => connection.db.execute(sql`select 2`));
    await expect(query()).resolves.toBeDefined();
  });

  it('fails a transaction with a running query as a normal error, and works again after', async () => {
    await restartDuring('select 2', () =>
      connection.db.transaction((tx) => tx.execute(sql`select 2`)),
    );
    await expect(query()).resolves.toBeDefined();
  });

  // Drizzle never gives the connection back when `begin` itself fails.
  it('does not lose a place in the pool when a transaction cannot begin', async () => {
    await restartDuring('begin', () =>
      connection.db.transaction((tx) => tx.execute(sql`select 1`)),
    );
    await expect(query()).resolves.toBeDefined();
  });

  it('fails a transaction that waits between two queries, and works again after', async () => {
    const running = connection.db.transaction(async (tx) => {
      await tx.execute(sql`select 1`);
      server.restart();
      await lossIsLogged();
      await tx.execute(sql`select 2`);
    });
    await expect(running).rejects.toThrow('Failed query');
    await expect(query()).resolves.toBeDefined();
  });
});
