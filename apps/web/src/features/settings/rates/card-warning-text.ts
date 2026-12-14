import type { CardWarning, CardWarningCode } from '@oneohm/domain';

type Say = (code: CardWarningCode, values: { label: string }) => string;

/** Rate card warnings as sentences; `t` is `costing.warnings`. */
export const cardWarningMessages = (warnings: readonly CardWarning[], t: Say): string[] =>
  warnings.map(({ code, label }) => t(code, { label }));
