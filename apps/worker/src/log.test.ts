import { DrizzleQueryError } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { log, TemporalLogger } from './log';

let written = '';

beforeEach(() => {
  written = '';
  vi.spyOn(console, 'info').mockImplementation((line) => {
    written += line;
  });
  vi.spyOn(process.stderr, 'write').mockImplementation((chunk) => {
    written += String(chunk);
    return true;
  });
});
afterEach(() => vi.restoreAllMocks());

const cause = Object.assign(new Error('duplicate key'), {
  code: '23505',
  detail: 'Key (phone)=(+919800000000) already exists.',
});
const error = new DrizzleQueryError('insert $1', ['Asha\nPatil', '+919800000000'], cause);

describe('the worker log', () => {
  it('writes a line of the relay without query values', () => {
    log(`[relay] ${error.message}`);
    expect(written).toContain('[relay] Failed query: insert $1\nparams: [redacted]');
    expect(written).not.toMatch(/Asha|Patil|919800000000/);
  });

  it('writes a failed Temporal job without query values, with where it happened', () => {
    new TemporalLogger().warn('Activity failed', { error, durationMs: 3 });
    expect(written).toContain('Activity failed');
    expect(written).toContain('durationMs: 3');
    expect(written).toContain('log.test.ts');
    expect(written).toContain('23505');
    expect(written).not.toMatch(/Asha|Patil|919800000000/);
  });

  it('writes a Temporal line with no error as it is', () => {
    new TemporalLogger().info('Worker state changed', { state: 'RUNNING' });
    expect(written).toMatch(/Worker state changed.*RUNNING/s);
  });
});
