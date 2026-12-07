'use client';

import type { PersonIdentity, PersonIdentityInput } from '@oneohm/api-contracts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { api, expectStatus } from '@/lib/api/api-client';

/** Not under the people key: refreshing the team list must not reload these. */
const identityKey = (personId: string) => ['person-identity', personId] as const;

/**
 * A person's Aadhaar, PAN and bank. The query holds only the masked view; the full numbers
 * from Show live in this hook's state and are dropped when the person changes or the sheet
 * closes (the hook unmounts). Nothing here goes to a URL, the console or analytics.
 */
export function usePersonIdentity(personId: string) {
  const client = useQueryClient();
  const masked = useQuery({
    queryKey: identityKey(personId),
    queryFn: () => expectStatus(api.people.getPersonIdentity({ params: { id: personId } }), 200),
    staleTime: 0,
    gcTime: 0,
  });
  const [full, setRevealed] = useState<PersonIdentity | null>(null);
  const revealed = full?.userId === personId ? full : null;

  const reveal = useCallback(async () => {
    const answer = await expectStatus(
      api.people.revealPersonIdentity({ params: { id: personId } }),
      200,
    );
    setRevealed(answer);
  }, [personId]);

  const save = useCallback(
    async (body: PersonIdentityInput) => {
      const saved = await expectStatus(
        api.people.updatePersonIdentity({ params: { id: personId }, body }),
        200,
      );
      // The answer is masked: what was shown in full is now out of date.
      setRevealed(null);
      client.setQueryData(identityKey(personId), saved);
      return saved;
    },
    [client, personId],
  );

  return {
    masked,
    shown: revealed ?? masked.data ?? null,
    revealed: revealed !== null,
    reveal,
    save,
  };
}
