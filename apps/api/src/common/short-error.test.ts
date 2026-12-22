import { createDatabaseConnection } from '@oneohm/database';
import { sql } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { shortError } from './short-error';

const caught = (work: Promise<unknown>) =>
  work.then(
    () => null,
    (error: unknown) => error,
  );

describe('an error in a few words for one log line', () => {
  // Nothing listens on port 1, so these are the errors of a real database that is away.
  const { db } = createDatabaseConnection('postgres://secret-user:secret@127.0.0.1:1/secret-db');

  it('gives only the code when a query cannot reach the database', async () => {
    const error = await caught(db.execute(sql`select ${'+919800000000'}`));
    expect(shortError(error)).toBe('ECONNREFUSED');
  });

  it('gives only the code when a transaction cannot reach the database', async () => {
    const error = await caught(db.transaction(async () => undefined));
    expect(shortError(error)).toBe('ECONNREFUSED');
  });

  it('gives only the code of an error from PostgreSQL', () => {
    const cause = Object.assign(
      new Error('password authentication failed for user "secret-user"'),
      {
        code: '28P01',
      },
    );
    expect(shortError(new Error('Failed query: select 1\nparams: 9800000000', { cause }))).toBe(
      '28P01',
    );
  });

  it('keeps the words of a lost connection, which has no code', () => {
    const cause = new Error('Connection terminated unexpectedly');
    expect(shortError(new Error('Failed query: select 1', { cause }))).toBe(cause.message);
  });

  it('keeps the words of any other error', () => {
    const rejected = Object.assign(new Error('RazorpayX 400: bad mode'), {
      code: 'BAD_REQUEST_ERROR',
    });
    expect(shortError(rejected)).toBe('RazorpayX 400: bad mode');
    expect(shortError('stopped')).toBe('stopped');
  });

  it('leaves out the query and its values when there is no cause', () => {
    expect(shortError(new Error('Failed query: select $1\nparams: 9800000000'))).toBe(
      'Failed query: select $1',
    );
  });
});
