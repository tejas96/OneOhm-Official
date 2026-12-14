'use client';

import type { CustomerGroup, CustomerGroupRef } from '@oneohm/api-contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, expectStatus } from '@/lib/api/api-client';

export const CUSTOMER_GROUPS_KEY = ['customer-groups'] as const;

/** Every group by name, archived ones too, with its customer count. */
export function useCustomerGroups(enabled = true) {
  return useQuery({
    queryKey: CUSTOMER_GROUPS_KEY,
    queryFn: () => expectStatus(api.customerGroups.listCustomerGroups(), 200),
    staleTime: 60_000,
    enabled,
  });
}

/** Groups and customers read their group from the same rows: refresh all three lists. */
function useRefreshGroups() {
  const client = useQueryClient();
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: CUSTOMER_GROUPS_KEY }),
      client.invalidateQueries({ queryKey: ['customers'] }),
      client.invalidateQueries({ queryKey: ['leads'] }),
    ]);
}

/**
 * Adds a group. `reuse` (pickers): a name already used answers that group instead of a
 * refusal, so typing "gharkul" twice never makes two groups.
 */
export function useCreateCustomerGroup() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: { name: string; note?: string | null; reuse?: boolean }) =>
      expectStatus(api.customerGroups.createCustomerGroup({ body }), 201),
    onSuccess: () => client.invalidateQueries({ queryKey: CUSTOMER_GROUPS_KEY }),
  });
}

export type GroupChange =
  | {
      readonly kind: 'update';
      readonly id: string;
      readonly body: { name?: string; note?: string | null; active?: boolean };
    }
  | { readonly kind: 'merge'; readonly id: string; readonly intoId: string };

/** Rename, archive, bring back or merge (Settings). */
export function useChangeCustomerGroup() {
  const refresh = useRefreshGroups();
  return useMutation({
    mutationFn: (change: GroupChange): Promise<CustomerGroup> =>
      change.kind === 'update'
        ? expectStatus(
            api.customerGroups.updateCustomerGroup({
              params: { id: change.id },
              body: change.body,
            }),
            200,
          )
        : expectStatus(
            api.customerGroups.mergeCustomerGroup({
              params: { id: change.id },
              body: { intoId: change.intoId },
            }),
            200,
          ),
    onSuccess: refresh,
  });
}

/** Puts the customer in a group, or takes them out (null). */
export function useSetCustomerGroup(customerId: string) {
  const refresh = useRefreshGroups();
  return useMutation({
    mutationFn: (group: CustomerGroupRef | null) =>
      expectStatus(
        api.crm.updateCustomer({
          params: { id: customerId },
          body: { groupId: group?.id ?? null },
        }),
        200,
      ),
    onSuccess: refresh,
  });
}

/** The customer's group, from the customer page already loaded (no second fetch there). */
export function useCustomerGroupOf(customerId: string, enabled = true) {
  const query = useQuery({
    queryKey: ['customers', 'detail', customerId],
    queryFn: () => expectStatus(api.crm.getCustomer({ params: { id: customerId } }), 200),
    enabled,
  });
  return { group: query.data?.group ?? null, ready: !enabled || query.isSuccess };
}
