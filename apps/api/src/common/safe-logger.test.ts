import { Logger } from '@nestjs/common';
import { DrizzleQueryError } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SafeLogger } from './safe-logger';

let written = '';
const keep = (chunk: unknown) => {
  written += String(chunk);
  return true;
};

beforeEach(() => {
  written = '';
  vi.spyOn(process.stdout, 'write').mockImplementation(keep);
  vi.spyOn(process.stderr, 'write').mockImplementation(keep);
  Logger.overrideLogger(new SafeLogger());
});
afterEach(() => {
  vi.restoreAllMocks();
  Logger.overrideLogger(true);
});

// The ways the modules log a caught error today.
describe('SafeLogger', () => {
  const error = new DrizzleQueryError('select $1', ['Asha\nPatil', '+919800000000']);
  const log = new Logger('Timer');
  const ways: Record<string, () => void> = {
    'error text in the message': () => log.error(`Check failed: ${String(error)}`),
    'a warning': () => log.warn(`Check failed: ${error.message}`),
    'the stack': () => log.error('Check failed', error.stack),
    'the error itself': () => log.error('Check failed', error),
  };

  it.each(Object.entries(ways))('writes no query value: %s', (_, write) => {
    write();
    expect(written).toContain('[Timer]');
    expect(written).toContain('Check failed');
    expect(written).toContain('params: [redacted]');
    expect(written).not.toMatch(/Asha|Patil|919800000000/);
  });

  it('keeps where it happened', () => {
    log.error('Check failed', error);
    expect(written).toContain('safe-logger.test.ts');
  });

  it('writes other lines as they are', () => {
    log.log('Updated 3 payouts.');
    expect(written).toContain('Updated 3 payouts.');
  });
});
