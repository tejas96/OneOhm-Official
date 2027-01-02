import { describe, expect, it } from 'vitest';
import { createKeeper, progressOf, toggleStep } from './progress';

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

describe('ticks on their way to the server', () => {
  const start = { doneStepIds: [] as string[], helpful: null };

  it('two quick ticks that both fail leave no tick', () => {
    const keeper = createKeeper();
    keeper.sending(start);
    keeper.sending({ doneStepIds: ['a'], helpful: null });
    expect(keeper.failed()).toBeNull();
    expect(keeper.failed()).toEqual(start);
  });

  it('a later save that worked wins over an earlier one that failed', () => {
    const keeper = createKeeper();
    keeper.sending(start);
    keeper.sending({ doneStepIds: ['a'], helpful: null });
    expect(keeper.failed()).toBeNull();
    expect(keeper.saved({ doneStepIds: ['a', 'b'] })).toEqual({
      doneStepIds: ['a', 'b'],
      helpful: null,
    });
  });

  it('a failed tick does not take away an answer that was saved', () => {
    const keeper = createKeeper();
    keeper.sending(start);
    keeper.sending(start);
    keeper.saved({ helpful: true });
    expect(keeper.failed()).toEqual({ doneStepIds: [], helpful: true });
  });
});
