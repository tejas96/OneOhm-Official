'use client';

import type { CustomerGroupRef } from '@oneohm/api-contracts';
import { Field, useToast } from '@oneohm/design-system/web';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { api, expectStatus } from '@/lib/api/api-client';
import { describeError } from '@/lib/api/api-error';
import { useCan } from '@/providers/current-user';
import { GroupPicker } from './group-picker';
import { useCustomerGroupOf, useSetCustomerGroup } from './use-customer-groups';

/**
 * The customer's group as chosen in a site form. The group belongs to the customer, so it
 * is saved on the customer after the site saves; untouched, nothing is sent.
 */
export function useGroupChoice(customerId: string, open: boolean) {
  const t = useTranslations('customerGroups.field');
  const toast = useToast();
  const allowed = useCan('customers.manage');
  const { group: current, ready } = useCustomerGroupOf(customerId, open && allowed);
  const [picked, setPicked] = useState<CustomerGroupRef | null | undefined>(undefined);
  const set = useSetCustomerGroup(customerId);
  useEffect(() => {
    if (!open) setPicked(undefined);
  }, [open]);
  const value = picked === undefined ? current : picked;
  const changed = picked !== undefined && (picked?.id ?? null) !== (current?.id ?? null);

  /** After the site saved: a failed group save is told, never undoes the site. */
  const save = async () => {
    if (!allowed || !changed) return;
    try {
      await set.mutateAsync(picked ?? null);
    } catch (error) {
      toast({ tone: 'error', title: t('saveFailed'), description: describeError(error) });
    }
  };
  return { allowed, ready, value, setValue: setPicked, save };
}

export interface GroupChoice {
  readonly allowed: boolean;
  readonly ready: boolean;
  readonly value: CustomerGroupRef | null;
  readonly setValue: (group: CustomerGroupRef | null) => void;
}

/**
 * The group for a lead becoming a customer: the customer exists only after converting, so
 * the group is saved on them then. Left empty, a matched customer keeps the group they had.
 */
export function useNewCustomerGroup(open: boolean) {
  const t = useTranslations('customerGroups.field');
  const toast = useToast();
  const allowed = useCan('customers.manage');
  const [value, setValue] = useState<CustomerGroupRef | null>(null);
  useEffect(() => {
    if (!open) setValue(null);
  }, [open]);
  const saveFor = async (customerId: string) => {
    if (!allowed || !value) return;
    try {
      await expectStatus(
        api.crm.updateCustomer({ params: { id: customerId }, body: { groupId: value.id } }),
        200,
      );
    } catch (error) {
      toast({ tone: 'error', title: t('saveFailed'), description: describeError(error) });
    }
  };
  return { allowed, ready: true, value, setValue, saveFor };
}

/** "Group — applies to this customer", for the Add site and Edit site forms. */
export function CustomerGroupField({ choice }: { readonly choice: GroupChoice }) {
  const t = useTranslations('customerGroups.field');
  if (!choice.allowed) return null;
  return (
    <Field label={t('label')} hint={t('hint')}>
      <GroupPicker value={choice.value} onChange={choice.setValue} disabled={!choice.ready} />
    </Field>
  );
}

/** The group inside a plain form: posts `groupId` (blank for none) with the other fields. */
export function GroupInput({
  initial,
  error,
}: {
  readonly initial: CustomerGroupRef | null;
  readonly error?: string | undefined;
}) {
  const t = useTranslations('customerGroups.input');
  const [value, setValue] = useState(initial);
  return (
    <Field label={t('label')} hint={t('hint')} error={error}>
      <input type="hidden" name="groupId" value={value?.id ?? ''} />
      <GroupPicker value={value} onChange={setValue} />
    </Field>
  );
}
