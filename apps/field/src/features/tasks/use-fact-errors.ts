import { fieldErrorsOf } from '@oneohm/mobile-ui';
import { useState } from 'react';

/**
 * The refused completion's errors by fact, less those of boxes changed since: a box the
 * person fixed stops showing the old error until the next try.
 */
export function useFactErrors(error: unknown) {
  const [changed, setChanged] = useState<{ after: unknown; keys: ReadonlySet<string> }>({
    after: null,
    keys: new Set(),
  });
  const changedKeys = changed.after === error ? changed.keys : new Set<string>();
  const errors = Object.fromEntries(
    Object.entries(fieldErrorsOf(error)).filter(
      ([key]) => !changedKeys.has(key.replace(/^facts\./, '')),
    ),
  );
  // A cable run sets three facts at once, so each change builds on the one before.
  const markChanged = (key: string) =>
    setChanged((current) => ({
      after: error,
      keys: new Set([...(current.after === error ? current.keys : []), key]),
    }));
  return { errors, markChanged };
}
