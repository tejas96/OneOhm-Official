import { describe, expect, it } from 'vitest';
import { saveStep } from './save-step';

describe('pressing Save', () => {
  const base = { problems: 0, warnings: '', shown: null, shownAt: 0, now: 10_000 };

  it('decides one thing for each press', () => {
    expect(saveStep({ ...base, problems: 2, warnings: 'a' })).toBe('problems');
    expect(saveStep(base)).toBe('save');
    expect(saveStep({ ...base, warnings: 'a' })).toBe('warn');
    expect(saveStep({ ...base, warnings: 'a', shown: 'a', shownAt: 8_000 })).toBe('save');
    expect(saveStep({ ...base, warnings: 'b', shown: 'a', shownAt: 1_000 })).toBe('warn');
  });

  it('does not take a double click for "Save anyway"', () => {
    expect(saveStep({ ...base, warnings: 'a', shown: 'a', shownAt: 9_500 })).toBe('wait');
  });
});
