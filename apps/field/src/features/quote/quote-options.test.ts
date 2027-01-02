import { describe, expect, it } from 'vitest';
import { parseKw, rupeesToPaise } from './quote-options';

describe('quick quote helpers', () => {
  it('reads sizes typed in kW', () => {
    expect(parseKw('5')).toBe(5000);
    expect(parseKw('3,3')).toBe(3300);
    expect(parseKw('0.1')).toBeNull();
    expect(parseKw('')).toBeNull();
  });

  it('reads rupees into paise', () => {
    expect(rupeesToPaise('5,000')).toBe(500_000);
    expect(rupeesToPaise('100.50')).toBe(10_050);
    expect(rupeesToPaise('')).toBe(0);
  });
});
