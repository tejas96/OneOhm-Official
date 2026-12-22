import { ConsoleLogger, type LogLevel } from '@nestjs/common';
import { errorForLog } from '@oneohm/database';
import { withoutQueryValues } from '@oneohm/shared';

/** The log of the whole API: no line shows the raw values of a failed query. */
export class SafeLogger extends ConsoleLogger {
  protected override stringifyMessage(message: unknown, logLevel: LogLevel): string {
    if (typeof message === 'string')
      return super.stringifyMessage(withoutQueryValues(message), logLevel);
    if (message instanceof Error) return super.stringifyMessage(errorForLog(message), logLevel);
    return super.stringifyMessage(message, logLevel);
  }

  protected override printStackTrace(stack: string): void {
    super.printStackTrace(stack && withoutQueryValues(stack));
  }
}
