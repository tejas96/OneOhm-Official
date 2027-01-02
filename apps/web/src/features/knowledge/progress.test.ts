import { describe, expect, it } from 'vitest';
import { progressOf, toggleStep } from './progress';

const steps = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({ id }));

describe('the reader’s progress', () => {
  it('adds a step when it is ticked and takes it away again', () => {
    expect(toggleStep(['a'], 'b')).toEqual(['a', 'b']);
    expect(toggleStep(['a', 'b'], 'a')).toEqual(['b']);
  });

  it('counts 2 of 6 as 33 percent', () => {
    expect(progressOf(steps, ['a', 'c'])).toEqual({ done: 2, total: 6, percent: 33 });
  });

  it('does not count a step that was removed from the guide', () => {
    expect(progressOf(steps, ['a', 'gone']).done).toBe(1);
  });

  it('has nothing to show for a guide with no steps', () => {
    expect(progressOf([], [])).toEqual({ done: 0, total: 0, percent: 0 });
  });
});
