import { describe, expect, it } from 'vitest';
import { safeErrorMessage, withoutQueryValues } from './query-values';

const FRAMES = [
  '    at PeopleService.find (/app/apps/api/dist/people.service.js:12:5)',
  '    at process.processTicksAndRejections (node:internal/process/task_queues:105:5)',
  '    at async Promise.all (index 0)',
  '    at new Promise (<anonymous>)',
  '    at async file:///app/apps/api/dist/main.js:3:1',
].join('\n');

describe('withoutQueryValues', () => {
  it('leaves other text as it is', () => {
    expect(withoutQueryValues('Payout 7: timed out')).toBe('Payout 7: timed out');
  });

  it('takes every value out, also over many lines, and keeps the stack lines', () => {
    const stack = `Error: Failed query: select 1\nparams: Flat 3\n    at Baner Road\n    at 10:30:15\nPune,+919800000000\n${FRAMES}`;
    expect(withoutQueryValues(stack)).toBe(
      `Error: Failed query: select 1\nparams: [redacted]\n${FRAMES}`,
    );
  });

  it('takes out a last line that only looks like a stack line', () => {
    const text = 'Failed query: select 1\nparams: Flat 3\n    at Baner Road\n    at 10:30:15';
    expect(withoutQueryValues(text)).toBe('Failed query: select 1\nparams: [redacted]');
  });
});

describe('safeErrorMessage', () => {
  it('gives the message of an error without the values of a query', () => {
    const error = new Error('Failed query: select 1\nparams: Asha\nPatil');
    expect(safeErrorMessage(error)).toBe('Failed query: select 1\nparams: [redacted]');
  });

  it('gives any other thrown value as text', () => {
    expect(safeErrorMessage('stopped')).toBe('stopped');
    expect(safeErrorMessage(undefined)).toBe('undefined');
  });
});
