'use client';

import type { CustomerGroup } from '@oneohm/api-contracts';
import { Button, Dialog, Field, Select, useToast } from '@oneohm/design-system/web';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { useChangeCustomerGroup } from '@/features/customer-groups/use-customer-groups';
import { describeError } from '@/lib/api/api-error';

/** Move every customer of `group` into another active group, then archive `group`. */
export function MergeGroupDialog({
  group,
  groups,
  onClose,
}: {
  readonly group: CustomerGroup | null;
  readonly groups: readonly CustomerGroup[];
  readonly onClose: () => void;
}) {
  const t = useTranslations('customerGroups.settings.mergeDialog');
  const settingsT = useTranslations('customerGroups.settings');
  const toast = useToast();
  const change = useChangeCustomerGroup();
  const [intoId, setIntoId] = useState<string | undefined>();
  useEffect(() => {
    if (group) setIntoId(undefined);
  }, [group]);
  const targets = groups.filter((other) => other.active && other.id !== group?.id);
  const merge = () => {
    if (!group || !intoId) return;
    change.mutate(
      { kind: 'merge', id: group.id, intoId },
      {
        onSuccess: () => {
          toast({ tone: 'success', title: settingsT('saved') });
          onClose();
        },
        onError: (error) =>
          toast({ tone: 'error', title: settingsT('failed'), description: describeError(error) }),
      },
    );
  };
  return (
    <Dialog
      open={group !== null}
      onOpenChange={(open) => !open && onClose()}
      title={t('title', { name: group?.name ?? '' })}
      size="sm"
      footer={
        <>
          <Button variant="quiet" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button variant="danger" pending={change.isPending} disabled={!intoId} onClick={merge}>
            {t('confirm')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5 pb-2">
        <p className="type-body-sm text-ink-muted">
          {t('body', { name: group?.name ?? '', count: group?.customerCount ?? 0 })}
        </p>
        <Field label={t('into')}>
          <Select
            value={intoId}
            onValueChange={setIntoId}
            placeholder={t('pick')}
            options={targets.map((other) => ({ value: other.id, label: other.name }))}
          />
        </Field>
      </div>
    </Dialog>
  );
}
