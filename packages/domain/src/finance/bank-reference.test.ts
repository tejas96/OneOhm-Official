import { describe, expect, it } from 'vitest';
import { bankReferenceKey, paperNumberKey } from './bank-reference';

describe('bank references', () => {
  it('reads the same number however it is typed', () => {
    expect(bankReferenceKey(' UTR-SAME-1 ')).toBe('utrsame1');
    expect(bankReferenceKey('utr same 1')).toBe('utrsame1');
  });

  it('leaves words and very short text alone', () => {
    expect(bankReferenceKey('GPay')).toBeNull();
    expect(bankReferenceKey('bank transfer')).toBeNull();
    expect(bankReferenceKey('12')).toBeNull();
    expect(bankReferenceKey(null)).toBeNull();
  });

  it('compares bill numbers at any length', () => {
    expect(paperNumberKey('INV-77')).toBe(paperNumberKey('inv 77'));
    expect(paperNumberKey('7')).toBe('7');
    expect(paperNumberKey('  - ')).toBeNull();
    expect(paperNumberKey('5-2')).not.toBe(paperNumberKey('52'));
    expect(paperNumberKey('2026/27/12')).toBe(paperNumberKey('2026-27-12'));
  });
});
