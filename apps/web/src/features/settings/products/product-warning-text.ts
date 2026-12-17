import type { ProductWarning, ProductWarningCode } from '@oneohm/domain';

type Say = (code: ProductWarningCode, values: Record<string, string>) => string;

/** Product warnings as sentences; `t` is `settings.products.dialog.warnings`. */
export const warningMessages = (warnings: readonly ProductWarning[], t: Say): string[] =>
  warnings.map(({ code, values }) => t(code, { ...values }));
