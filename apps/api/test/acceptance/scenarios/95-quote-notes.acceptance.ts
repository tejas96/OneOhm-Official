import { QUOTATION_NOTES_MAX } from '@oneohm/api-contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bodyOf } from '../support/care';
import { closeDb } from '../support/db';
import { Session } from '../support/http';
import { createQuotation, newCustomer } from '../support/sales';
import { openChat } from '../support/send';

// Notes on a quotation (PR 18): sales writes them while the quote is open. They are for the
// team only: never in the customer's WhatsApp message.

interface Noted {
  readonly notes?: string | null;
}

describe('Quote notes', () => {
  let admin: Session;
  beforeAll(async () => {
    admin = await Session.admin();
  });
  afterAll(closeDb);

  it('keeps trimmed notes, clears them with blank text, and leaves them out of the customer message', async () => {
    const customer = await newCustomer(admin, { name: 'Quote Notes (test)' });
    const quotation = await createQuotation(admin, customer);
    const notes = 'Roof needs a 20 ft ladder.\nCustomer asked for Tata panels.';

    const saved = await admin.patch<Noted>(`/quotations/${quotation.id}/notes`, {
      notes: `  ${notes}  `,
    });
    expect(saved.notes).toBe(notes);
    expect((await admin.get<Noted>(`/quotations/${quotation.id}`)).notes).toBe(notes);

    await openChat(customer.phone, customer.customerId);
    await admin.post(`/quotations/${quotation.id}/send`, {});
    expect(await bodyOf(customer.phone)).not.toContain('ladder');

    // A sent quote is still open: notes may change, and blank text clears them.
    const cleared = await admin.patch<Noted>(`/quotations/${quotation.id}/notes`, {
      notes: '   ',
    });
    expect(cleared.notes).toBeNull();
  });

  it(`takes ${QUOTATION_NOTES_MAX} characters, refuses more, and refuses any change on a closed quote`, async () => {
    const customer = await newCustomer(admin, { name: 'Quote Notes Closed (test)' });
    const quotation = await createQuotation(admin, customer);
    const path = `/quotations/${quotation.id}/notes`;

    expect(
      (await admin.raw('PATCH', path, { notes: 'x'.repeat(QUOTATION_NOTES_MAX + 1) })).status,
    ).toBe(400);
    expect(
      (await admin.raw('PATCH', path, { notes: 'x'.repeat(QUOTATION_NOTES_MAX) })).status,
    ).toBe(200);

    await admin.post(`/quotations/${quotation.id}/reject`, {
      reason: 'Customer chose another firm.',
    });
    const closed = await admin.raw('PATCH', path, { notes: 'Too late.' });
    expect(closed.status).toBe(409);
    expect(closed.text).toContain('not_open');
    expect((await admin.get<Noted>(`/quotations/${quotation.id}`)).notes).toBe(
      'x'.repeat(QUOTATION_NOTES_MAX),
    );
  });
});
