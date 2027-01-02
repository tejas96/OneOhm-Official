import type { Server } from 'node:http';

/**
 * Node ends a request that is not complete in 5 minutes. A 100 MB video from a site office
 * on a slow line needs longer, and would stop at the same place on each try. The headers
 * keep their short limit, and only people who may upload get to send a large body.
 */
const UPLOAD_MS = 30 * 60_000;

export function allowSlowUploads(server: Server): void {
  server.requestTimeout = UPLOAD_MS;
}
