import type pg from 'pg';
import { describe, expect, it } from 'vitest';
import { leadNotes } from './customer-notes.js';
import { type LeadOwners, leadOwner, readLeadOwners } from './lead-owner.js';

// Old people: ann works here, bob has left, zed never came to the new app.
const users = new Map([
  ['old-ann', 'ann'],
  ['old-bob', 'bob'],
]);
const owners = (newOwner: string | null): LeadOwners => ({
  active: new Set(['ann', 'desk']),
  names: new Map([
    ['ann', 'Ann'],
    ['bob', 'Bob'],
    ['desk', 'Desk'],
  ]),
  newOwner,
});
const customer = (assignee: string | null, creator: string | null) => ({
  id: 'c',
  assignee_id: assignee,
  created_by: creator,
});

describe('who owns an imported lead', () => {
  it('is the person assigned, else whoever created it', () => {
    const at = owners('desk');
    expect(leadOwner(users, at, customer('old-ann', 'old-bob'), true)).toEqual({
      id: 'ann',
      before: null,
    });
    expect(leadOwner(users, at, customer(null, 'old-ann'), true).id).toBe('ann');
    expect(leadOwner(users, at, customer('old-zed', 'old-ann'), true).id).toBe('ann');
  });

  it('is the new owner when an open lead belongs to someone who has left', () => {
    expect(leadOwner(users, owners('desk'), customer('old-bob', 'old-ann'), true)).toEqual({
      id: 'desk',
      before: 'Bob',
    });
  });

  it('is the new owner when an open lead has nobody in the new app', () => {
    expect(leadOwner(users, owners('desk'), customer('old-zed', null), true)).toEqual({
      id: 'desk',
      before: null,
    });
  });

  it('stays the old person on a won or lost lead, also when they have left', () => {
    expect(leadOwner(users, owners('desk'), customer('old-bob', null), false)).toEqual({
      id: 'bob',
      before: null,
    });
    expect(leadOwner(users, owners(null), customer(null, null), false).id).toBeNull();
  });

  it('stops the run when an open lead needs a new owner and none is set', () => {
    expect(() => leadOwner(users, owners(null), customer('old-bob', null), true)).toThrow(
      'LEADS_NEW_OWNER',
    );
  });

  it('is kept in the lead notes when it changed', () => {
    expect(leadNotes({}, null, 'Bob')).toBe('Owner in the old app: Bob');
    expect(leadNotes({}, null, null)).toBeNull();
  });
});

describe('the new owner of leads', () => {
  const people = [
    { id: 'ann', full_name: 'Ann', email: 'ann@x.test', status: 'active', can: true },
    { id: 'bob', full_name: 'Bob', email: 'bob@x.test', status: 'inactive', can: true },
    { id: 'cat', full_name: 'Cat', email: 'cat@x.test', status: 'active', can: false },
    { id: 'dan', full_name: 'Dan', email: null, status: 'active', can: true },
  ];
  const target = { query: async () => ({ rows: people }) } as unknown as pg.Client;

  it('is found by email, in any case', async () => {
    const found = await readLeadOwners(target, ' Ann@X.test ');
    expect(found.newOwner).toBe('ann');
    expect([...found.active]).toEqual(['ann', 'cat', 'dan']);
    expect(found.names.get('bob')).toBe('Bob');
  });

  it('may be left out', async () => {
    expect((await readLeadOwners(target, undefined)).newOwner).toBeNull();
    expect((await readLeadOwners(target, ' ')).newOwner).toBeNull();
  });

  it('must be there, active, and allowed to work on leads; the message has no email', async () => {
    for (const email of ['nobody@x.test', 'bob@x.test', 'cat@x.test']) {
      const refused = readLeadOwners(target, email);
      await expect(refused).rejects.toThrow('LEADS_NEW_OWNER');
      await expect(refused).rejects.not.toThrow(email);
    }
  });
});
