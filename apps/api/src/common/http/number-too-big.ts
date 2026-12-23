/** Postgres "numeric value out of range": a number too big for its column. */
const OUT_OF_RANGE = '22003';

/** Drizzle wraps the driver's error, so the code can be one or two causes down. */
export function isNumberTooBig(error: unknown): boolean {
  let at: unknown = error;
  for (let depth = 0; depth < 4 && at instanceof Error; depth += 1) {
    if ((at as { code?: unknown }).code === OUT_OF_RANGE) return true;
    at = at.cause;
  }
  return false;
}
