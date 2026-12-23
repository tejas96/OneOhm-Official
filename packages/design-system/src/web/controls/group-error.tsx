'use client';

import { useOpenError, valueText } from '../../forms';

/** A save's message about a whole group (lines, ticks); it goes once the group changes. */
export function GroupError({
  message,
  value,
}: {
  readonly message: string | undefined;
  /** What the group holds now. */
  readonly value: unknown;
}) {
  const shown = useOpenError(message, valueText(value));
  if (!shown) return null;
  return (
    <p role="alert" data-field-error="" className="type-body-sm text-overdue">
      {shown}
    </p>
  );
}
