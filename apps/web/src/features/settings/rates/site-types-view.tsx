'use client';

import type { RateCardSettings } from '@oneohm/api-contracts';
import { Button, ResponsiveTable, type TableColumn } from '@oneohm/design-system/web';
import { type SiteSetup, type StructureType, structureKinds } from '@oneohm/domain';
import { formatInr } from '@oneohm/shared';
import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { SiteTypeSheet } from './site-type-sheet';
import { AddStructureKind, useKindName } from './structure-kind-add';

interface Row {
  readonly type: StructureType;
  readonly site: SiteSetup;
}

/**
 * What a quick quote assumes about each kind of site until the survey measures it
 * (PRD 3.9): the structure and its parts, the cable routes, the crew and equipment.
 */
export function SiteTypesView({ settings }: { readonly settings: RateCardSettings }) {
  const card = settings.rates;
  const t = useTranslations('costing.sites');
  const routeT = useTranslations('costing.routes');
  // The card as it was when the sheet opened: a reload meanwhile must not hide a clash.
  const [editing, setEditing] = useState<{
    readonly type: StructureType;
    readonly settings: RateCardSettings;
  } | null>(null);
  const [adding, setAdding] = useState<RateCardSettings | null>(null);
  const nameOf = useKindName();
  const kinds = structureKinds(card).map((kind) => ({ type: kind.key, site: kind.site }));
  const archived = kinds.filter((row) => row.site.archived);
  const label = (key: string) => card.rateLines.find((line) => line.key === key)?.label ?? key;

  const columns: readonly TableColumn<Row>[] = [
    {
      key: 'type',
      header: t('columns.type'),
      primary: true,
      cell: (row) => (
        <span className="flex min-w-0 flex-col">
          <button
            type="button"
            onClick={() => setEditing({ type: row.type, settings })}
            className="oh-stretched-link truncate text-left type-body font-medium text-ink hover:text-accent"
          >
            {nameOf(row.type, row.site)}
          </button>
          <span className="truncate type-body-sm text-ink-faint">{row.site.label}</span>
        </span>
      ),
    },
    {
      key: 'structure',
      header: t('columns.structure'),
      cell: (row) =>
        row.site.parts.length > 0
          ? t('parts', { count: row.site.parts.length })
          : t('perKw', {
              price: formatInr(
                card.pricing.mode === 'margin'
                  ? row.site.perKw.costPaise
                  : row.site.perKw.pricePaise,
              ),
            }),
    },
    {
      key: 'routes',
      header: t('columns.routes'),
      hideOnPhone: true,
      cell: (row) => (
        <span className="flex flex-col type-body-sm text-ink-muted">
          {row.site.routes.map((route, index) => (
            <span key={index} className="whitespace-nowrap">
              {t('route', {
                kind: routeT(route.kind),
                across: route.acrossM,
                up: route.upPerFloorM,
                runs: route.runs,
              })}
            </span>
          ))}
        </span>
      ),
    },
    {
      key: 'crew',
      header: t('columns.crew'),
      cell: (row) =>
        row.site.crew.length > 0
          ? t('crew', {
              people: row.site.crew.reduce((sum, member) => sum + member.workers, 0),
              pace: row.site.kwPerDay,
            })
          : t('noCrew'),
    },
    {
      key: 'equipment',
      header: t('columns.equipment'),
      hideOnPhone: true,
      cell: (row) =>
        row.site.equipment.length > 0
          ? row.site.equipment.map((item) => label(item.rate)).join(', ')
          : '—',
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <p className="max-w-2xl type-body-sm text-ink-muted">{t('intro')}</p>
        <Button variant="primary" leadingIcon={<Plus />} onClick={() => setAdding(settings)}>
          {t('add.open')}
        </Button>
      </div>
      <ResponsiveTable
        caption={t('caption')}
        columns={columns}
        rows={kinds.filter((row) => !row.site.archived)}
        rowKey={(row) => row.type}
      />
      {archived.length > 0 && (
        <section className="flex flex-col gap-2 opacity-70">
          <h3 className="type-body font-medium text-ink-muted">{t('archived')}</h3>
          <ResponsiveTable
            caption={t('archivedCaption')}
            columns={columns}
            rows={archived}
            rowKey={(row) => row.type}
          />
        </section>
      )}
      <SiteTypeSheet
        settings={editing?.settings ?? settings}
        type={editing?.type ?? null}
        onClose={() => setEditing(null)}
      />
      <AddStructureKind
        settings={adding ?? settings}
        open={adding !== null}
        onClose={() => setAdding(null)}
        onAdded={(type, saved) => {
          setAdding(null);
          setEditing({ type, settings: saved });
        }}
      />
    </div>
  );
}
