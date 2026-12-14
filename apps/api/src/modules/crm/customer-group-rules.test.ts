import { describe, expect, it } from 'vitest';
import { GROUP_NAME_INDEX, groupNameClash, nameTaken, tidyGroupName } from './customer-group-rules';

describe('customer group rules', () => {
  it('keeps one space between words', () => {
    expect(tidyGroupName('  Gharkul   Phase 2 ')).toBe('Gharkul Phase 2');
  });

  it('says a name is taken, and where an archived one can be brought back', () => {
    expect(nameTaken({ name: 'Gharkul', active: true }).message).toBe(
      'A group named "Gharkul" already exists.',
    );
    expect(nameTaken({ name: 'Gharkul', active: false }).message).toContain('archived');
  });

  it('turns the database refusal of a second same name into a field message', () => {
    const clash = groupNameClash({ code: '23505', constraint_name: GROUP_NAME_INDEX });
    expect(clash?.status).toBe(400);
    expect(groupNameClash({ cause: { code: '23505', constraint: GROUP_NAME_INDEX } })).not.toBe(
      null,
    );
    expect(groupNameClash({ code: '23505', constraint_name: 'other_unique' })).toBeNull();
  });
});
