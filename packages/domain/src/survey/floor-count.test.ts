import { describe, expect, it } from 'vitest';
import { floorsAboveGround, floorsInWords } from './floor-count';

describe('floor count', () => {
  it('saves the floors above the ground floor', () => {
    expect([1, 2, 3, 4].map(floorsAboveGround)).toEqual([0, 1, 2, 3]);
    expect(floorsAboveGround(0)).toBe(0);
  });

  it("keeps the customer's own count in words", () => {
    expect(floorsInWords(1)).toBe('ground floor only');
    expect(floorsInWords(2)).toBe('2 floors');
    expect(floorsInWords(4, true)).toBe('4 or more floors');
  });
});
