'use client';

import type { Discom, DiscomOffice } from '@oneohm/api-contracts';
import {
  Button,
  EmptyState,
  ResponsiveTable,
  StatusPill,
  type TableColumn,
  useToast,
} from '@oneohm/design-system/web';
import { officeLabel } from '@oneohm/domain';
import { Building2, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { ListSkeleton, LoadError } from '@/components/query-state';
import { describeError } from '@/lib/api/api-error';
import { formatPhone } from '@/lib/format/contact';
import { OfficeDialog } from './office-dialog';
import { useDiscomOffices, useSaveDiscomOffice } from './use-discom-offices';

type Editing = DiscomOffice | 'new' | null;

/** A person and their mobile, as a call link. */
function Incharge({
  name,
  phone,
}: {
  readonly name: string | null;
  readonly phone: string | null;
}) {
  if (!name && !phone) return <span className="text-ink-faint">—</span>;
  return (
    <span className="flex min-w-0 flex-col">
      {name && <span className="truncate">{name}</span>}
      {phone && (
        <a
          href={`tel:${phone}`}
          className="type-body-sm text-ink-muted tabular-nums hover:text-accent"
        >
          {formatPhone(phone)}
        </a>
      )}
    </span>
  );
}

/**
 * One DISCOM's offices (catalog spec §2): circle, division and sub-division with their
 * in-charge people. Sites name their office; liaisoning works office by office.
 */
export function OfficesSection({ discom }: { readonly discom: Discom }) {
  const t = useTranslations('discomSetup.offices');
  const setupT = useTranslations('discomSetup');
  const toast = useToast();
  const offices = useDiscomOffices(discom.id, true);
  const save = useSaveDiscomOffice(discom.id);
  const [editing, setEditing] = useState<Editing>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const toggle = async (office: DiscomOffice) => {
    setBusy(office.id);
    try {
      const { id: _i, discomId: _d, sites: _s, ...fields } = office;
      await save(office.id, { ...fields, active: !office.active });
      toast({
        title: office.active
          ? t('archived', { name: officeLabel(office) })
          : t('restored', { name: officeLabel(office) }),
        tone: 'success',
      });
    } catch (error) {
      toast({ title: setupT('failed'), description: describeError(error), tone: 'error' });
    } finally {
      setBusy(null);
    }
  };

  const columns: readonly TableColumn<DiscomOffice>[] = [
    {
      key: 'office',
      header: t('columns.office'),
      primary: true,
      cell: (office) => (
        <span className="flex min-w-0 flex-col">
          <button
            type="button"
            onClick={() => setEditing(office)}
            className="oh-stretched-link text-left type-body font-medium text-ink hover:text-accent"
          >
            {officeLabel(office)}
          </button>
          <span className="type-body-sm text-ink-faint">
            {t('circleOf', { circle: office.circle })}
          </span>
        </span>
      ),
    },
    {
      key: 'division',
      header: t('columns.divisionIncharge'),
      cell: (o) => <Incharge name={o.divisionInchargeName} phone={o.divisionInchargePhone} />,
    },
    {
      key: 'circle',
      header: t('columns.circleIncharge'),
      cell: (o) => <Incharge name={o.circleInchargeName} phone={o.circleInchargePhone} />,
    },
    {
      key: 'sites',
      header: t('columns.sites'),
      align: 'end',
      cell: (office) => <span className="tabular-nums">{office.sites}</span>,
    },
    {
      key: 'status',
      header: t('columns.status'),
      cell: (office) => (
        <span className="relative z-10 flex flex-wrap items-center gap-2">
          <StatusPill
            size="sm"
            tone={office.active ? 'onTrack' : 'neutral'}
            label={office.active ? t('active') : t('archivedLabel')}
          />
          <Button
            size="sm"
            variant="quiet"
            pending={busy === office.id}
            onClick={() => void toggle(office)}
          >
            {office.active ? t('archive') : t('restore')}
          </Button>
        </span>
      ),
    },
  ];

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h2 className="type-display-md text-ink">{t('title')}</h2>
          <p className="max-w-2xl type-body text-ink-muted">{t('intro')}</p>
        </div>
        <Button variant="secondary" leadingIcon={<Plus />} onClick={() => setEditing('new')}>
          {t('add')}
        </Button>
      </div>
      {offices.isPending && <ListSkeleton label={t('loading')} rows={3} />}
      {offices.isError && <LoadError error={offices.error} onRetry={() => offices.refetch()} />}
      {offices.data && offices.data.length === 0 && (
        <EmptyState icon={<Building2 />} title={t('emptyTitle')} description={t('emptyBody')} />
      )}
      {offices.data && offices.data.length > 0 && (
        <ResponsiveTable
          caption={t('title')}
          columns={columns}
          rows={offices.data}
          rowKey={(office) => office.id}
        />
      )}
      <OfficeDialog
        discom={discom}
        office={editing === 'new' ? null : editing}
        open={editing !== null}
        onClose={() => setEditing(null)}
      />
    </section>
  );
}
