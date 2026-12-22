/** A PostgreSQL code (57P01) or a system one (ECONNREFUSED). */
const DATABASE_CODE = /^([0-9A-Z]{5}|E[A-Z_]+)$/;

/**
 * An error in a few words, for one log line. A database error gives its code only: its own
 * text holds the query with its values, or the address of the database.
 */
export function shortError(error: unknown): string {
  let cause = error;
  while (cause instanceof Error && cause.cause !== undefined) cause = cause.cause;
  if (!(cause instanceof Error)) return String(cause);
  const { code } = cause as Error & { readonly code?: unknown };
  if (typeof code === 'string' && DATABASE_CODE.test(code)) return code;
  return cause.message.split('\n', 1)[0] ?? cause.name;
}
