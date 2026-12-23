import { describe, expect, it } from 'vitest';
import { readableAction, readableKey, summarise, viewEntry } from './audit-format';
import { valueText } from './audit-value';

describe('readableAction', () => {
  it('turns a code into a sentence', () => {
    expect(readableAction('quotation.discount_approved')).toBe('Quotation discount approved');
  });
});

describe('readableKey', () => {
  it('splits camelCase and drops the unit', () => {
    expect(readableKey('flagDistanceM')).toBe('Flag distance');
    expect(readableKey('discountPaise')).toBe('Discount');
    expect(readableKey('startMin')).toBe('Start time');
    expect(readableKey('taxRateBp')).toBe('Tax rate');
    expect(readableKey('dcr')).toBe('DCR');
    expect(readableKey('city')).toBe('City');
  });
});

describe('valueText', () => {
  it('shows empty values as a dash and nested data as JSON', () => {
    expect(valueText('x', null)).toBe('—');
    expect(valueText('x', { a: 1 })).toBe('{\n  "a": 1\n}');
  });

  it('gives a number its unit', () => {
    expect(valueText('discountPaise', 150000)).toContain('1,500');
    expect(valueText('startMin', 690)).toBe('11:30 am');
    expect(valueText('taxRateBp', 500)).toBe('5 %');
    expect(valueText('systemWp', 5500)).toBe('5.5 kW');
    expect(valueText('wattageWp', 600)).toBe('600 W');
    expect(valueText('flagDistanceM', 200)).toBe('200 m');
    expect(valueText('floors', 2)).toBe('2');
  });

  it('says yes, no, a day and a stored key in words', () => {
    expect(valueText('dcr', false)).toBe('No');
    expect(valueText('flagged', true)).toBe('Yes');
    expect(valueText('day', '2026-12-23')).toBe('23 Dec 2026');
    expect(valueText('method', 'bank_transfer')).toBe('Bank transfer');
    expect(valueText('note', 'ask Ravi first')).toBe('ask Ravi first');
  });

  it('names a right with the words from Settings', () => {
    const words = (value: string) => (value === 'finance.view' ? 'See finance' : undefined);
    expect(valueText('rightsAdded', ['finance.view'], words)).toBe('See finance');
  });
});

describe('summarise', () => {
  it('joins simple values and skips nested ones, blanks and codes', () => {
    expect(
      summarise({
        city: 'Sangli',
        taxRateBp: 500,
        extra: { a: 1 },
        none: null,
        taskId: '0dfb2213-ca09-4d76-82ba-98b1d46f283c',
      }),
    ).toBe('City: Sangli · Tax rate: 5 %');
    expect(summarise(null)).toBe('');
  });

  it('says what a value was before', () => {
    expect(summarise({ before: { name: 'A' }, after: { name: 'B' } })).toBe('Name: A → B');
  });
});

describe('viewEntry', () => {
  it('has nothing for empty data', () => {
    expect(viewEntry(null)).toEqual({ changes: [], details: [] });
  });

  it('lists plain data as details', () => {
    const view = viewEntry({ method: 'otp', meta: { a: 1 } });
    expect(view.changes).toEqual([]);
    expect(view.details.map((row) => [row.label, row.block])).toEqual([
      ['Method', false],
      ['Meta', true],
    ]);
  });

  it('shows only the fields that changed between before and after', () => {
    const view = viewEntry({
      before: { city: 'Pune', floors: 1 },
      after: { city: 'Sangli', floors: 1 },
      note: 'moved',
    });
    expect(view.changes).toEqual([{ key: 'city', label: 'City', from: 'Pune', to: 'Sangli' }]);
    expect(view.details.map((row) => row.key)).toEqual(['note']);
  });

  it('pairs from with to', () => {
    const view = viewEntry({ from: 'low', to: 'high', taskId: 'abc' });
    expect(view.changes).toEqual([{ key: 'from-to', label: 'Value', from: 'low', to: 'high' }]);
    expect(view.details.map((row) => row.key)).toEqual(['taskId']);
  });

  it('keeps a lone from as a plain detail', () => {
    const view = viewEntry({ from: 'low' });
    expect(view.changes).toEqual([]);
    expect(view.details).toHaveLength(1);
  });
});
