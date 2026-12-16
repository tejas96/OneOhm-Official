import { describe, expect, it } from 'vitest';
import { isSameClick } from './same-click';

describe('an answer that comes too soon', () => {
  it('is the second half of a double click, not an answer', () => {
    expect(isSameClick(10_000, 10_120)).toBe(true);
    expect(isSameClick(10_000, 10_999)).toBe(true);
    expect(isSameClick(10_000, 11_000)).toBe(false);
  });
});
