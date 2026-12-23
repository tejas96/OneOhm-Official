import type { FinanceOverview, ProjectDetail } from '@oneohm/api-contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeDb, rows } from '../support/db';
import { Session } from '../support/http';
import { milestoneOf, recordPayment } from '../support/money';
import { type Sale, sellProject, today } from '../support/sales';

type Failure = { code: string; message: string };

// The customer steps back: work stops, nothing is owed any more, the money received can go back.
describe('Project cancel', () => {
  let admin: Session;
  let sale: Sale;

  const cancel = (reason: string) =>
    admin.raw<ProjectDetail & Failure>('POST', `/projects/${sale.project.id}/cancel`, { reason });
  const customerOwes = async () =>
    (await admin.get<FinanceOverview>('/finance/overview')).receivables.customerPaise;

  beforeAll(async () => {
    admin = await Session.admin();
    sale = await sellProject(admin, { name: 'Project Cancel Customer (test)' });
  });
  afterAll(closeDb);

  it('asks for a reason, and for the contractor order to be closed first', async () => {
    expect((await cancel('x')).status).toBe(400);
    const refused = await cancel('The customer moved away (test)');
    expect(refused.status).toBe(409);
    expect(refused.body.code).toBe('work_order_open');

    const orders = await admin.get<{ id: string; status: string }[]>(
      `/work-orders?projectId=${sale.project.id}`,
    );
    for (const order of orders.filter((row) => row.status !== 'cancelled'))
      await admin.post(`/work-orders/${order.id}/cancel`, { reason: 'No work any more (test)' });
  });

  it('takes the dues back and keeps the money received ready to refund', async () => {
    const advance = milestoneOf(sale.project, 'quotation_accepted');
    await recordPayment(admin, sale.project.id, advance, 'upi', { amountPaise: 100_000 });
    const before = await customerOwes();
    const done = await cancel('The customer moved away (test)');
    expect(done.status).toBe(200);
    expect(done.body.status).toBe('cancelled');
    expect(await customerOwes()).toBe(before - (advance.amountPaise - 100_000));

    const late = await admin.raw<Failure>('POST', `/projects/${sale.project.id}/payments`, {
      milestoneId: advance.id,
      payer: 'customer',
      amountPaise: 1_000,
      method: 'upi',
      receivedOn: today(),
      reference: `UTR-LATE-${Date.now()} (test)`,
    });
    expect(late.status).toBe(409);
    await admin.post(`/finance/projects/${sale.project.id}/refunds`, {
      milestoneId: advance.id,
      amountPaise: 100_000,
      method: 'upi',
      paidOn: today(),
      reason: 'Project cancelled (test)',
    });
  });

  it('stops the work, says why in the history, and happens once', async () => {
    const [task] = sale.project.tasks;
    const started = await admin.raw<Failure>('POST', `/tasks/${task?.id}/start`);
    expect(started.status).toBe(409);
    expect(started.body.code).toBe('project_cancelled');
    const history = await rows<{ message: string }>(
      "SELECT message FROM project_activities WHERE project_id = $1 AND kind = 'cancelled'",
      [sale.project.id],
    );
    expect(history).toEqual([{ message: 'Project cancelled: The customer moved away (test)' }]);
    const again = await cancel('Once more (test)');
    expect(again.status).toBe(409);
    expect(again.body.code).toBe('project_cancelled');
  });
});
