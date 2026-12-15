import { describe, expect, it } from 'vitest';
import {
  cleanNumberText,
  isShorthand,
  readNumberText,
  textAfterChange,
  textOnFocus,
  toText,
} from './number-text';

const paise = (raw: string) => readNumberText(raw, 'paise');

describe('number text', () => {
  it('drops letters and minus signs, never negative or NaN', () => {
    expect(paise('abc')).toEqual({ text: '', value: null });
    expect(paise('-500')).toEqual({ text: '500', value: 50_000 });
    expect(paise('1e5')).toEqual({ text: '15', value: 1_500 });
    expect(paise('0x10').value).toBe(1_000);
    expect(paise('Infinity').value).toBeNull();
  });

  it('keeps at most two decimals for paise: no fraction of a paisa', () => {
    expect(paise('12.345')).toEqual({ text: '12.34', value: 1_234 });
    expect(paise('0.29').value).toBe(29);
    expect(Number.isInteger(paise('1.005').value)).toBe(true);
  });

  it('reads pasted rupee text with Indian commas, symbols and spaces', () => {
    expect(paise('₹1,000.50')).toEqual({ text: '1000.50', value: 100_050 });
    expect(paise('1,00,000').value).toBe(1_00_000_00);
    expect(paise('Rs. 2,500').value).toBe(250_000);
    expect(paise('INR 2,500').value).toBe(250_000);
    expect(paise(' 1 000 ').value).toBe(100_000);
  });

  it('removes leading zeros', () => {
    expect(paise('007').text).toBe('7');
    expect(paise('000').text).toBe('0');
    expect(paise('00.5').text).toBe('0.5');
    expect(paise('.5')).toEqual({ text: '0.5', value: 50 });
  });

  it('stops very large numbers short of unsafe integers', () => {
    const big = paise('9'.repeat(40));
    expect(big.text).toHaveLength(12);
    expect(Number.isSafeInteger(big.value)).toBe(true);
  });

  it('keeps partial typing and treats a lone point as empty', () => {
    expect(paise('12.')).toEqual({ text: '12.', value: 1_200 });
    expect(paise('.')).toEqual({ text: '.', value: null });
    expect(paise('')).toEqual({ text: '', value: null });
  });

  it('follows each unit', () => {
    expect(readNumberText('18.5%', 'basisPoints')).toEqual({ text: '18.5', value: 1_850 });
    expect(readNumberText('3.5', 'whole')).toEqual({ text: '3.', value: 3 });
    expect(readNumberText('2.125', 'watts').value).toBe(2_125);
    expect(readNumberText('115.5', 'decimal').value).toBe(115.5);
    expect(cleanNumberText('1,2,3', 'whole')).toBe('123');
  });

  it('shows stored values back as typed', () => {
    expect(toText(100_050, 'paise')).toBe('1000.5');
    expect(toText(null, 'paise')).toBe('');
    expect(toText(1_850, 'basisPoints')).toBe('18.5');
  });

  it('never turns a decimal into a bigger whole number', () => {
    // Key by key, as a person types: the point stays, later digits do not enter.
    const typed = (keys: string) =>
      [...keys].reduce((text, key) => readNumberText(text + key, 'whole').text, '');
    expect(typed('3.3')).toBe('3.');
    expect(readNumberText(typed('3.3'), 'whole').value).toBe(3);
    expect(readNumberText(typed('547.5'), 'whole').value).toBe(547);
    expect(readNumberText('1,00,000.50', 'whole').value).toBe(1_00_000);
  });

  it('empties a box that holds 0 when a person enters it, and keeps it empty while they edit', () => {
    expect(textOnFocus('0', 0)).toBe('');
    expect(textOnFocus('24', 2_400)).toBe('24');
    expect(textAfterChange({ text: '', value: 0, unit: 'paise', editing: true })).toBe('');
    expect(textAfterChange({ text: '', value: 0, unit: 'paise', editing: false })).toBe('0');
    expect(textAfterChange({ text: '12.', value: 1_200, unit: 'paise', editing: true })).toBe(
      '12.',
    );
    expect(textAfterChange({ text: '12', value: 50_000, unit: 'paise', editing: true })).toBe(
      '500',
    );
  });

  it('does not read "1.2 lakh" as 1.2', () => {
    for (const raw of [
      '1.2 lakh',
      '1.2lac',
      '1.2L',
      '1.2 L',
      '2 crore',
      '2 cr',
      '5k',
      '5 thousand',
    ])
      expect(isShorthand(raw), raw).toBe(true);
    for (const raw of ['5 kW', '₹12,720.50', 'Rs. 2,500', '550 Wp', '12 years'])
      expect(isShorthand(raw), raw).toBe(false);
  });
});
