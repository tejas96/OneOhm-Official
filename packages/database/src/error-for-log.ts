/** A line of a stack trace, such as `    at PeopleService.find (/app/dist/people.js:12:5)`. */
const STACK_LINE = /^ {4}at .*(?:(?:[/\\]|node:).*:\d+:\d+|<anonymous>|index \d+|native)\)?$/;

/**
 * Text that is safe to log. The message of a failed query ends with `params:` and its raw
 * values (names, phone numbers, emails). A value can hold line breaks, so everything after
 * `params:` goes, except the stack lines at the end: they say where it happened.
 */
export function withoutQueryValues(text: string): string {
  const start = text.search(/params:/i);
  if (start === -1) return text;
  const lines = text.slice(start).split('\n');
  const valuesEnd = lines.findLastIndex((line) => !STACK_LINE.test(line)) + 1;
  return [`${text.slice(0, start)}params: [redacted]`, ...lines.slice(valuesEnd)].join('\n');
}

/**
 * Any thrown value as text that is safe to log. Never log a database error itself: printed as
 * an object it also shows `params` and the row in `cause.detail`. Of its cause only the code stays.
 */
export function errorForLog(error: unknown): string {
  if (!(error instanceof Error)) return withoutQueryValues(String(error));
  const text = withoutQueryValues(error.stack ?? String(error));
  const code = error.cause instanceof Error && 'code' in error.cause ? error.cause.code : null;
  return code ? `${text}\n    cause: ${code}` : text;
}
