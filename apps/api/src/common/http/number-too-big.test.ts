import { describe, expect, it } from 'vitest';
import { isNumberTooBig } from './number-too-big';

const outOfRange = Object.assign(new Error('bigint out of range'), { code: '22003' });

describe('isNumberTooBig', () => {
  it('finds the database code on the error or under it', () => {
    expect(isNumberTooBig(outOfRange)).toBe(true);
    expect(isNumberTooBig(new Error('Failed query', { cause: outOfRange }))).toBe(true);
  });

  it('leaves every other error alone', () => {
    expect(isNumberTooBig(new Error('no'))).toBe(false);
    expect(isNumberTooBig(Object.assign(new Error('dup'), { code: '23505' }))).toBe(false);
    expect(isNumberTooBig(null)).toBe(false);
  });
});
