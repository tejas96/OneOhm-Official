'use client';

import { noteSaveErrors } from '@oneohm/design-system/forms';
import { useCallback, useState } from 'react';

type Checks = Readonly<Record<string, string>>;

/**
 * What the form itself found wrong when Save was pressed, by field. Like the server's
 * messages, each goes once its box changes and comes back with the next Save.
 */
export function useFoundChecks(): readonly [Checks, (found: Checks) => void] {
  const [checks, setChecks] = useState<Checks>({});
  const setFound = useCallback((found: Checks) => {
    noteSaveErrors(found);
    setChecks(found);
  }, []);
  return [checks, setFound];
}
