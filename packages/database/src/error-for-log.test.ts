import { DrizzleQueryError } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { errorForLog } from './error-for-log';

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
