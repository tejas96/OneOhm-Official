import { auditLog, bankPayouts, jobRuns, notifyHolders } from '@oneohm/database';
import { DrizzleQueryError } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Actor } from '../../common/auth/actor';
import type { Environment } from '../../config/environment';
import { BankPayoutsService } from './bank-payouts.service';
import type { PayoutGateway } from './payout-gateway';
import { PayoutSyncService } from './payout-sync.service';

vi.mock('@oneohm/database', async (original) => ({
  ...(await original<typeof import('@oneohm/database')>()),
  notifyHolders: vi.fn(async () => 0),
}));
vi.mock('./payout-options', () => ({
  payoutOptionsFor: async () => ({ problem: null, leftPaise: 10_000 }),
}));
vi.mock('./payout-reserve', () => ({ reservePayout: async () => ({ id: 'payout-1' }) }));
vi.mock('./payees', () => ({
  payeeOf: async () => ({
    kind: 'vendor',
    id: 'v1',
    name: 'Sunrise Traders',
    phone: null,
    bank: { name: 'Sunrise Traders', ifsc: 'HDFC0000001', accountNumber: '0001112223' },
    hold: { heldUntil: null, releasedAt: null, changedByUserId: null },
  }),
}));

const failedQuery = new DrizzleQueryError('select $1', ['Asha\nPatil', '+919800000000']);
const WITHOUT_VALUES = 'Failed query: select $1\nparams: [redacted]';

const link = (rows: () => unknown[]): unknown =>
  new Proxy(
    {},
    {
      get: (_, key) =>
        key === 'then'
          ? (ok: (rows: unknown[]) => void, fail: (error: unknown) => void) => {
              try {
                ok(rows());
              } catch (error) {
                fail(error);
              }
            }
          : () => link(rows),
    },
  );

/** Reads answer per table (nothing when not listed); inserts are kept with their table. */
function fakeDb(tables: ReadonlyMap<unknown, () => unknown[]>) {
  const inserted: { table: unknown; value: Record<string, unknown> }[] = [];
  const db = {
    select: () => ({ from: (table: unknown) => link(tables.get(table) ?? (() => [])) }),
    update: () => link(() => []),
    insert: (table: unknown) => ({
      values: (value: Record<string, unknown>) => {
        inserted.push({ table, value });
        return link(() => []);
      },
    }),
  };
  return { db: db as never, inserted };
}

beforeEach(() => vi.spyOn(process.stderr, 'write').mockReturnValue(true));
afterEach(() => vi.restoreAllMocks());

describe('what a bank transfer keeps and shows of a failed query', () => {
  const actor = {
    userId: 'fin',
    capabilities: new Set(['finance.view', 'finance.approve_payments']),
  };
  const sent = {
    payout: { id: 'payout-1', createdAt: new Date(), updatedAt: new Date() },
    payeeName: 'Sunrise Traders',
  };
  const sendWith = (gateway: Partial<PayoutGateway>) => {
    const { db, inserted } = fakeDb(new Map([[bankPayouts, () => [sent]]]));
    const service = new BankPayoutsService(
      db,
      { mode: 'live', provider: 'razorpayx', ...gateway } as PayoutGateway,
      {} as Environment,
      {} as PayoutSyncService,
    );
    return { inserted, result: service.send(actor as unknown as Actor, 'b1') };
  };
  const refuse = async () => {
    throw failedQuery;
  };

  it('has no values in the note of a transfer we are not sure about', async () => {
    const { inserted, result } = sendWith({
      createContact: async () => 'c1',
      createFundAccount: async () => 'fa1',
      createPayout: refuse,
    });
    await result;
    const audit = inserted.find((row) => row.table === auditLog)?.value;
    expect(audit).toMatchObject({ action: 'payout.unsure', data: { note: WITHOUT_VALUES } });
  });

  it('has no values in the answer when the payee could not be set up', async () => {
    const { result } = sendWith({ createContact: refuse });
    await expect(result).rejects.toThrow(
      `Could not set up Sunrise Traders with RazorpayX: ${WITHOUT_VALUES}. Nothing was sent.`,
    );
  });
});

describe('the alert that RazorpayX cannot be reached', () => {
  it('has no values of a failed query in its title', async () => {
    const { db } = fakeDb(
      new Map<unknown, () => unknown[]>([
        [
          bankPayouts,
          () => {
            throw failedQuery;
          },
        ],
        [jobRuns, () => Array(3).fill({ status: 'failed', at: new Date(), error: 'x' })],
      ]),
    );
    await new PayoutSyncService(db, {} as PayoutGateway).run();
    expect(vi.mocked(notifyHolders).mock.lastCall?.[2]).toMatchObject({
      kind: 'payout_sync_failing',
      title: `OneOhm cannot reach RazorpayX: ${WITHOUT_VALUES}`,
    });
  });
});
