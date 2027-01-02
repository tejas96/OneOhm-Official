import { createServer } from 'node:http';
import { describe, expect, it } from 'vitest';
import { allowSlowUploads } from './slow-uploads';

describe('allowSlowUploads', () => {
  it('gives a 100 MB video on a 1 Mbps line the time it needs', () => {
    const server = createServer();
    allowSlowUploads(server);
    const needed = (100 * 1024 * 1024 * 8) / 1_000_000;
    expect(server.requestTimeout / 1000).toBeGreaterThan(needed);
  });

  it('still drops a caller who never finishes the headers', () => {
    const server = createServer();
    allowSlowUploads(server);
    expect(server.headersTimeout).toBe(60_000);
  });
});
