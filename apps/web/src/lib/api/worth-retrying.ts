import { ApiError } from './api-error';

/**
 * QA F16: a file the server refused (wrong kind, too big, not allowed) fails the same way
 * again, so only a lost connection or a server hiccup offers a retry.
 */
export const worthRetrying = (error: unknown): boolean =>
  !(error instanceof ApiError) ||
  error.status === 0 ||
  error.status === 408 ||
  error.status === 429 ||
  error.status >= 500;
