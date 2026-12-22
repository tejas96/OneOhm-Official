// What step 14 checks on the target before it writes a customer.
import type pg from 'pg';
import type { Row } from './customer-import.js';
import { phoneE164 } from './shared.js';

/**
 * A customer the team already added in the new app would be there twice. The run stops before
 * it writes anything, and a person decides.
 */
export async function assertNobodyTwice(target: pg.Client, customers: Row[]): Promise<void> {
  const phones = customers.flatMap((c) => phoneE164(String(c.phone ?? '')) ?? []);
  const { rows } = await target.query<{ n: number }>(
    'select count(*)::int n from customers where phone_e164 = any($1)',
    [phones],
  );
  const there = rows[0]?.n ?? 0;
  if (there > 0)
    throw new Error(`${there} of these customers are already in the new app. Nothing was saved.`);
}
