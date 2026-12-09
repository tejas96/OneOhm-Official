'use client';

import type { DiscomOfficeInput } from '@oneohm/api-contracts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, expectStatus } from '@/lib/api/api-client';

export const OFFICE_KEYS = {
  all: ['discom-offices'] as const,
  list: (discomId: string, archived: boolean) =>
    ['discom-offices', discomId, archived ? 'all' : 'active'] as const,
};

/**
 * One DISCOM's offices (Settings → DISCOMs → Offices): active ones for pickers, or all of
 * them, archived too, for Settings.
 */
export function useDiscomOffices(discomId: string | null, includeArchived = false) {
  return useQuery({
    queryKey: OFFICE_KEYS.list(discomId ?? '', includeArchived),
    queryFn: () =>
      expectStatus(
        api.discomOffices.listDiscomOffices({
          params: { id: discomId ?? '' },
          query: includeArchived ? { includeArchived: true } : {},
        }),
        200,
      ),
    enabled: Boolean(discomId),
    staleTime: 60_000,
  });
}

/** Saves an office (new when `id` is null), archive and restore included. */
export function useSaveDiscomOffice(discomId: string) {
  const client = useQueryClient();
  return async (id: string | null, body: DiscomOfficeInput) => {
    const saved = id
      ? await expectStatus(api.discomOffices.updateDiscomOffice({ params: { id }, body }), 200)
      : await expectStatus(
          api.discomOffices.createDiscomOffice({ params: { id: discomId }, body }),
          201,
        );
    await client.invalidateQueries({ queryKey: OFFICE_KEYS.all });
    return saved;
  };
}
