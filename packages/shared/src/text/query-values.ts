/** A line of a stack trace, such as `    at PeopleService.find (/app/dist/people.js:12:5)`. */
const STACK_LINE = /^ {4}at .*(?:(?:[/\\]|node:).*:\d+:\d+|<anonymous>|index \d+|native)\)?$/;

/**
 * Text that is safe to log, save or show. The message of a failed query ends with `params:` and
 * its raw values (names, phone numbers, emails). A value can hold line breaks, so everything
 * after `params:` goes, except the stack lines at the end: they say where it happened.
 */
export function withoutQueryValues(text: string): string {
  const start = text.search(/params:/i);
  if (start === -1) return text;
  const lines = text.slice(start).split('\n');
  const valuesEnd = lines.findLastIndex((line) => !STACK_LINE.test(line)) + 1;
  return [`${text.slice(0, start)}params: [redacted]`, ...lines.slice(valuesEnd)].join('\n');
}

/** The message of any thrown value, without the values of a failed query. */
export function safeErrorMessage(error: unknown): string {
  return withoutQueryValues(error instanceof Error ? error.message : String(error));
}
