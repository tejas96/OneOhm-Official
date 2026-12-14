import { describe, expect, it } from 'vitest';
import { monthCsv, phoneCell } from './month-sheet-csv';

describe('phoneCell', () => {
  it('writes an Indian mobile as Excel keeps it: text, no plus sign', () => {
    expect(phoneCell('+919876543210')).toBe('98765 43210');
  });

  it('groups other numbers and leaves empty ones empty', () => {
    expect(phoneCell('+14155550100')).toBe('141 5555 0100');
    expect(phoneCell(null)).toBeNull();
  });
});

describe('monthCsv bank columns', () => {
  const sheet = { month: '2026-11', showsPay: false, status: 'open', rows: [] } as never;

  it('adds the masked salary bank only when given', () => {
    expect(monthCsv(sheet).headers).not.toContain('IFSC');
    expect(monthCsv(sheet, new Map()).headers.slice(-3)).toEqual([
      'Bank account holder',
      'Bank account',
      'IFSC',
    ]);
  });
});
