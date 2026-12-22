import type { Database } from '@oneohm/database';
import { DrizzleQueryError } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { paced } from './paced';

describe('a marketing job that fails', () => {
  it('keeps its error without the values of a failed query', async () => {
    const saved: Record<string, unknown>[] = [];
    const db = {
      insert: () => ({
        values: (values: Record<string, unknown>) => {
          saved.push(values);
          return { onConflictDoUpdate: async () => undefined };
        },
      }),
    } as unknown as Database;
    const failed = new DrizzleQueryError('select $1', ['Asha\nPatil', '+919800000000']);
    const job = paced(db, 'Asia/Kolkata', 'audiences', 'every', async () => {
      throw failed;
    });
    await expect(job()).rejects.toBe(failed);
    expect(saved[0]?.lastError).toBe('Failed query: select $1\nparams: [redacted]');
  });
});
