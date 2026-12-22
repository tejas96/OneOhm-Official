import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool, type PoolClient, type PoolConfig } from 'pg';
import * as schema from './schema';

export type Schema = typeof schema;
export type Database = NodePgDatabase<Schema>;
/** The transaction handle Drizzle passes to `db.transaction(async (tx) => …)`. */
export type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];
/** Either the pooled database or an open transaction. */
export type DatabaseExecutor = Database | Transaction;

export interface DatabaseConnection {
  readonly db: Database;
  readonly pool: Pool;
  close(): Promise<void>;
}

export function createDatabaseConnection(
  connectionString: string,
  options: Omit<PoolConfig, 'connectionString'> = {},
): DatabaseConnection {
  const pool = new Pool({ connectionString, max: 10, idleTimeoutMillis: 30_000, ...options });
  surviveLostConnections(pool);
  const db = drizzle(pool, { schema });
  return { db, pool, close: () => pool.end() };
}

/**
 * A database restart closes every connection, and `pg` reports each one as an `error` event: Node
 * stops the process when nobody listens. The pool listens only while a connection is idle, so
 * each connection gets its own listener; the query or transaction on it fails as a normal error,
 * and the next one gets a new connection.
 */
function surviveLostConnections(pool: Pool): void {
  const inUse = new WeakSet<PoolClient>();
  pool.on('acquire', (client) => inUse.add(client));
  pool.on('release', (_error, client) => inUse.delete(client));
  pool.on('connect', (client) => {
    client.on('error', (error) => {
      logLostConnection(error);
      if (!inUse.has(client)) return;
      // Give it back here: Drizzle does not when `begin` failed, and its place would stay taken
      // for good. A later release by the transaction itself then has nothing left to do.
      const release = client.release;
      client.release = () => undefined;
      release(error);
    });
  });
  // The loss of an idle connection again, already logged above.
  pool.on('error', () => undefined);
}

/** The message and code only: the error object also carries the host, user and password. */
function logLostConnection(error: Error & { readonly code?: string }): void {
  console.error(
    `Database connection lost: ${error.message}${error.code ? ` (${error.code})` : ''}`,
  );
}
