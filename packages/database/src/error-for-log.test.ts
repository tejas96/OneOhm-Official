import { DrizzleQueryError } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { errorForLog, withoutQueryValues } from './error-for-log';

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

describe('errorForLog', () => {
  const cause = Object.assign(new Error('duplicate key'), {
    code: '23505',
    detail: 'Key (phone)=(+919800000000) already exists.',
  });

  it('gives a failed query without its values, with where it happened and the database code', () => {
    const text = errorForLog(new DrizzleQueryError('insert $1', ['+919800000000'], cause));
    expect(text).toContain('Failed query: insert $1\nparams: [redacted]\n    at ');
    expect(text).toContain('error-for-log.test.ts');
    expect(text).toContain('cause: 23505');
    expect(text).not.toContain('919800000000');
  });

  it('gives any other thrown value as text', () => {
    expect(errorForLog('stopped')).toBe('stopped');
    expect(errorForLog(undefined)).toBe('undefined');
  });
});
