import { errorForLog } from '@oneohm/database';
import { withoutQueryValues } from '@oneohm/shared';
import { DefaultLogger, type LogLevel, type LogMetadata } from '@temporalio/worker';

/** One line of the worker's own log, without the raw values of a failed query. */
export function log(line: string): void {
  console.info(`${new Date().toISOString()} ${withoutQueryValues(line)}`);
}

/** Temporal logs a failed activity with its whole error; a failed query would show its values. */
export class TemporalLogger extends DefaultLogger {
  override log(level: LogLevel, message: string, meta?: LogMetadata): void {
    super.log(level, message, meta?.error ? { ...meta, error: errorForLog(meta.error) } : meta);
  }
}
