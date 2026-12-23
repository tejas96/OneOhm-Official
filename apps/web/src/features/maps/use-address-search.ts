'use client';

import type { AddressPlace, AddressSuggestion } from '@oneohm/api-contracts';
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { newPressId } from '@/features/send-to-customer/use-send-to-customer';
import { api, expectStatus } from '@/lib/api/api-client';
import { useDebouncedValue } from '@/lib/use-debounced-value';

/** Fewer letters find half of India; the API asks for the same. */
const MIN_LETTERS = 3;
const MAX_LETTERS = 200;

/**
 * Addresses matching `typed` (empty: no search), and reading the one picked. `available`
 * is false while Google cannot be asked: people then type the address by hand.
 */
export function useAddressSearch(typed: string) {
  const [session, setSession] = useState(newPressId);
  const term = useDebouncedValue(typed.trim().slice(0, MAX_LETTERS), 300);
  const wanted = typed.trim().length >= MIN_LETTERS && term.length >= MIN_LETTERS;
  const search = useQuery({
    queryKey: ['maps', 'address-search', term],
    queryFn: () =>
      expectStatus(api.maps.searchAddress({ body: { q: term, session } }), 200).catch(() => ({
        available: false,
        suggestions: [],
      })),
    enabled: wanted,
    staleTime: 5 * 60_000,
    placeholderData: keepPreviousData,
    retry: false,
  });
  const pick = useMutation({
    mutationFn: async (picked: AddressSuggestion): Promise<AddressPlace | null> => {
      const answer = await expectStatus(
        api.maps.pickAddress({ params: { placeId: picked.placeId }, query: { session } }),
        200,
      ).catch(() => ({ place: null }));
      return answer.place;
    },
    // Google closes the session with the pick; the next search needs a new one.
    onSettled: () => setSession(newPressId()),
  });
  return {
    suggestions: wanted ? (search.data?.suggestions ?? []) : [],
    searching: search.isFetching || pick.isPending,
    available: search.data?.available ?? true,
    pick: pick.mutateAsync,
  };
}
