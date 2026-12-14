import type { PersonIdentity } from '@oneohm/api-contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeDb, rows } from '../support/db';
import { Session } from '../support/http';
import { type OwnPerson, ownPerson, retire } from '../support/people';
import { STAFF } from '../support/team';

// Staff profile fields (spec 2026-12-07): HR adds Aadhaar and bank; Sales cannot see them;
// the numbers are encrypted at rest, shown masked, and every reveal is in the audit log.
const AADHAAR = '234123412346';
const ACCOUNT = '123456789012';

describe('staff identity and bank', () => {
  let admin: Session;
  let hr: Session;
  let sales: Session;
  let person: OwnPerson;

  beforeAll(async () => {
    admin = await Session.admin();
    hr = await Session.code(STAFF.hr.phone);
    sales = await Session.code(STAFF.sales.phone);
    person = await ownPerson(admin, 'Identity Person (test)');
  });

  afterAll(async () => {
    await retire(admin, [person]);
    await closeDb();
  });

  it('HR saves Aadhaar, PAN and bank and gets them back masked', async () => {
    const saved = await hr.put<PersonIdentity>(`/people/${person.id}/identity`, {
      aadhaar: AADHAAR,
      pan: 'ABCDE1234F',
      bankAccountName: 'Identity Person',
      bankAccountNumber: ACCOUNT,
      bankAccountNumberConfirm: ACCOUNT,
      bankIfsc: 'SBIN0001234',
    });
    expect(saved).toMatchObject({
      aadhaar: 'XXXX XXXX 2346',
      pan: 'XXXXX1234X',
      bankAccountNumber: '•••• 9012',
      bankIfsc: 'SBIN0001234',
      revealed: false,
    });
    const [stored] = await rows<{ aadhaar_enc: string; bank_account_enc: string }>(
      'SELECT aadhaar_enc, bank_account_enc FROM person_identity WHERE user_id = $1',
      [person.id],
    );
    expect(stored?.aadhaar_enc).not.toContain(AADHAAR);
    expect(stored?.bank_account_enc).not.toContain(ACCOUNT);
  });

  it('refuses a wrong Aadhaar check digit', async () => {
    const reply = await hr.raw('PUT', `/people/${person.id}/identity`, { aadhaar: '234123412347' });
    expect(reply.status).toBe(400);
  });

  it('Sales cannot see, reveal or change it', async () => {
    for (const [method, path] of [
      ['GET', `/people/${person.id}/identity`],
      ['POST', `/people/${person.id}/identity/reveal`],
      ['PUT', `/people/${person.id}/identity`],
    ] as const) {
      const reply = await sales.raw(method, path, method === 'PUT' ? { aadhaar: null } : undefined);
      expect({ path, method, status: reply.status }).toEqual({ path, method, status: 403 });
    }
  });

  it('HR reveals the full numbers, and the reveal is audited without them', async () => {
    const shown = await hr.post<PersonIdentity>(`/people/${person.id}/identity/reveal`);
    expect(shown).toMatchObject({ aadhaar: AADHAAR, bankAccountNumber: ACCOUNT, revealed: true });
    const audit = await rows<{ action: string; data: unknown }>(
      "SELECT action, data FROM audit_log WHERE entity_id = $1 AND action LIKE 'person.identity_%'",
      [person.id],
    );
    expect(audit.map((row) => row.action).sort()).toEqual([
      'person.identity_revealed',
      'person.identity_updated',
    ]);
    expect(JSON.stringify(audit)).not.toContain(AADHAAR);
  });
});
