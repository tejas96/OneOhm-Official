import { type ArgumentsHost, Logger } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ErrorFilter } from './error.filter';

const logged = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
afterEach(() => logged.mockClear());

function catchIt(exception: unknown) {
  const json = vi.fn();
  const status = vi.fn(() => ({ json }));
  const host = { switchToHttp: () => ({ getResponse: () => ({ status }) }) };
  new ErrorFilter().catch(exception, host as unknown as ArgumentsHost);
  return { status, json, log: logged.mock.calls.flat().join('\n') };
}

describe('an unexpected error', () => {
  it('logs no query value, in the message or in the stack', () => {
    const { log } = catchIt(new Error('Failed query: select 1\nparams: +919800000000'));
    expect(log).toContain('Failed query: select 1');
    expect(log).not.toContain('919800000000');
  });

  it('logs no part of a value that has line breaks', () => {
    const { log } = catchIt(
      new Error('Failed query: select 1\nparams: Flat 3\n    at Baner Road\nPune,+919800000000'),
    );
    expect(log).not.toMatch(/Flat 3|Baner Road|Pune|919800000000/);
  });

  it('keeps the lines that say where it happened', () => {
    const error = new Error('Failed query: select 1\nparams: +919800000000');
    const frames = error.stack?.split('\n').filter((line) => line.startsWith('    at ')) ?? [];
    expect(frames.length).toBeGreaterThan(1);
    expect(catchIt(error).log).toContain(frames.join('\n'));
  });

  it('tells the caller nothing about it', () => {
    const { status, json } = catchIt(new Error('Failed query: select 1\nparams: +919800000000'));
    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith({
      message: 'Something went wrong on our side. Please try again.',
      code: 'internal',
    });
  });
});
