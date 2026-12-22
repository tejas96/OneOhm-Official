import { Logger } from '@nestjs/common';
import { createDatabaseConnection, type Database } from '@oneohm/database';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { scripted } from '../site-activity/travel-test-kit';
import type { PayoutGateway } from './payout-gateway';
import { PayoutSyncService } from './payout-sync.service';

// Nothing listens on port 1: the real client then fails as it does when the database is away.
const away = createDatabaseConnection('postgres://secret-user:secret@127.0.0.1:1/secret-db').db;

function checker() {
  let db: Database = away;
  const gateway = {
    mode: 'live',
    provider: 'razorpayx',
    fetchPayout: vi.fn(async () => null),
    createPayout: vi.fn(),
  };
  const current = new Proxy({} as Database, { get: (_, key) => Reflect.get(db, key, db) });
  const service = new PayoutSyncService(current, gateway as unknown as PayoutGateway);
  return { service, gateway, use: (next: Database) => (db = next) };
}

const logged = vi.spyOn(Logger.prototype, 'error');
beforeEach(() => logged.mockReset().mockImplementation(() => undefined));

describe('the payout check when the database is away', () => {
  it('logs short lines and does not fail', async () => {
    const { service } = checker();
    await expect(service.run()).resolves.toEqual({ updated: 0 });
    expect(logged.mock.calls).toEqual([
      ['RazorpayX check failed: ECONNREFUSED'],
      ['Could not raise the sync alert: ECONNREFUSED'],
    ]);
  });

  it('only asks about the payout at the next turn, and never sends one', async () => {
    const { service, gateway, use } = checker();
    await service.run();
    const open = {
      id: 'row-1',
      provider: 'razorpayx',
      providerPayoutId: 'pout_1',
      status: 'processing',
    };
    use(scripted([[open], [], []]).tx as unknown as Database);
    await service.run();
    expect(gateway.fetchPayout).toHaveBeenCalledExactlyOnceWith('pout_1');
    expect(gateway.createPayout).not.toHaveBeenCalled();
  });
});
