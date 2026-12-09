import { describe, expect, it } from 'vitest';
import { pickerRows } from './group-picker-rows';

const GHARKUL = { id: 'g1', name: 'Gharkul Phase 2', active: true };
const SAI = { id: 'g2', name: 'Sai Nagar', active: true };
const OLD = { id: 'g3', name: 'Old Colony', active: false };
const GROUPS = [GHARKUL, SAI, OLD];

const kinds = (rows: ReturnType<typeof pickerRows>) =>
  rows.map((row) =>
    row.kind === 'group' ? row.group.name : row.kind === 'create' ? `+${row.name}` : '-',
  );

describe('group picker rows', () => {
  it('offers "No group" and the active groups before anything is typed', () => {
    expect(kinds(pickerRows(GROUPS, '', null))).toEqual(['-', 'Gharkul Phase 2', 'Sai Nagar']);
  });

  it('keeps an archived group only for the customer already in it', () => {
    expect(kinds(pickerRows(GROUPS, '', 'g3'))).toContain('Old Colony');
  });

  it('narrows to matches and offers to create a new name', () => {
    expect(kinds(pickerRows(GROUPS, 'ghar', null))).toEqual(['Gharkul Phase 2', '+ghar']);
  });

  it('never offers to create a name that exists in any case', () => {
    expect(kinds(pickerRows(GROUPS, '  sai   NAGAR ', null))).toEqual(['Sai Nagar']);
    expect(kinds(pickerRows(GROUPS, 'old colony', null))).toEqual([]);
  });

  it('needs two letters before offering a new group', () => {
    expect(kinds(pickerRows(GROUPS, 'x', null))).toEqual([]);
  });
});
