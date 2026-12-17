import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type pg from 'pg';
import { beforeAll, describe, expect, it } from 'vitest';
import { commitIfComplete, Ledger } from './shared.js';

describe('a run saves only when every record adds up', () => {
  beforeAll(() => {
    process.env.LEGACY_REPORTS_DIR = mkdtempSync(join(tmpdir(), 'legacy-reports-'));
  });

  const target = () => {
    const sent: string[] = [];
    const client = { query: async (sql: string) => sent.push(sql) } as unknown as pg.Client;
    return { client, sent };
  };

  it('commits a complete run', async () => {
    const ledger = new Ledger('customers', { customer_profiles: 1 });
    ledger.note('customer_profiles', 'c1', 'moved', 'customer', 'n1');
    ledger.total('leads', 1, 1);
    const { client, sent } = target();
    await commitIfComplete(client, ledger);
    expect(sent).toEqual(['commit']);
  });

  it('does not commit when a record failed', async () => {
    const ledger = new Ledger('customers', { customer_profiles: 1 });
    ledger.note('customer_profiles', 'c1', 'failed', 'no site');
    const { client, sent } = target();
    await expect(commitIfComplete(client, ledger)).rejects.toThrow(/Nothing was saved/);
    expect(sent).toEqual([]);
  });

  it('does not commit when a total does not match', async () => {
    const ledger = new Ledger('customers', { customer_profiles: 1 });
    ledger.note('customer_profiles', 'c1', 'moved', 'customer', 'n1');
    ledger.total('leads', 2, 1);
    const { client, sent } = target();
    await expect(commitIfComplete(client, ledger)).rejects.toThrow(/Nothing was saved/);
    expect(sent).toEqual([]);
  });
});
