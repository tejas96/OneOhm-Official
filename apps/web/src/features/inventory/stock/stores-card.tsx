'use client';

import type { StockLocation } from '@oneohm/api-contracts';
import { Button, Card, StatusPill } from '@oneohm/design-system/web';
import { Plus, Warehouse } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { formatPhone } from '@/lib/format/contact';
import { useCan } from '@/providers/current-user';
import { useLocations } from '../use-inventory';
import { StoreDialog } from './store-dialog';

type Editing = StockLocation | 'new' | null;

/** The stores stock is kept in, with who to call at each (catalog spec §3). */
export function StoresCard() {
  const t = useTranslations('inventory.stores');
  const locations = useLocations();
  const canManage = useCan('inventory.manage');
  const [editing, setEditing] = useState<Editing>(null);
  const stores = locations.data ?? [];
  if (stores.length === 0 && !canManage) return null;
  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="type-title-lg text-ink">{t('title')}</h2>
          <p className="type-body-sm text-ink-muted">{t('description')}</p>
        </div>
        {canManage && (
          <Button
            size="sm"
            variant="secondary"
            leadingIcon={<Plus />}
            onClick={() => setEditing('new')}
          >
            {t('add')}
          </Button>
        )}
      </div>
      <ul className="flex flex-col divide-y divide-hairline">
        {stores.map((store) => (
          <li key={store.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div className="flex min-w-0 items-start gap-3">
              <Warehouse aria-hidden className="mt-0.5 size-4 shrink-0 text-ink-faint" />
              <div className="flex min-w-0 flex-col">
                <span className="type-body font-medium text-ink">
                  {store.name} <span className="font-mono text-ink-faint">{store.code}</span>
                </span>
                <span className="type-body-sm text-ink-muted">
                  {store.contactName || store.contactPhone
                    ? [store.contactName, store.contactPhone && formatPhone(store.contactPhone)]
                        .filter(Boolean)
                        .join(' · ')
                    : t('noContact')}
                </span>
                {store.contactEmail && (
                  <span className="type-body-sm text-ink-faint">{store.contactEmail}</span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {!store.active && <StatusPill size="sm" tone="neutral" label={t('inactive')} />}
              {canManage && (
                <Button size="sm" variant="quiet" onClick={() => setEditing(store)}>
                  {t('edit')}
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>
      <StoreDialog
        store={editing === 'new' ? null : editing}
        open={editing !== null}
        onClose={() => setEditing(null)}
      />
    </Card>
  );
}
