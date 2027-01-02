import { describe, expect, it } from 'vitest';
import { publishProblems, readMinutes } from './publish-check';

const step = (title: string) => ({ title });

describe('publishProblems', () => {
  it('names everything that is missing', () => {
    expect(
      publishProblems({ title: ' ', department: null, summary: '', steps: [step('A')] }),
    ).toEqual(['title', 'department', 'summary', 'steps']);
  });

  it('wants a title on each step', () => {
    const draft = { title: 'T', department: 'sales' as const, summary: 'S' };
    expect(publishProblems({ ...draft, steps: [step('A'), step(' ')] })).toEqual(['step_title']);
    expect(publishProblems({ ...draft, steps: [step('A'), step('B')] })).toEqual([]);
  });
});

describe('readMinutes', () => {
  it('counts 200 words a minute, rounded up, and never less than 1', () => {
    expect(readMinutes([])).toBe(1);
    expect(readMinutes(['one two three'])).toBe(1);
    expect(readMinutes([Array(201).fill('word').join(' ')])).toBe(2);
    expect(readMinutes([Array(200).fill('word').join(' '), ' ', 'लीड बनाओ'])).toBe(2);
  });
});
