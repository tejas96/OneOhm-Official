'use client';

import type { RateCardSettings, RateCardValues } from '@oneohm/api-contracts';
import {
  Badge,
  Button,
  EmptyState,
  ResponsiveTable,
  Select,
  type TableColumn,
} from '@oneohm/design-system/web';
import {
  type CostingCard,
  RATE_KINDS,
  type RateKind,
  rateUses,
  withCatalogPrices,
} from '@oneohm/domain';
import { formatInr } from '@oneohm/shared';
import { Plus, Ruler } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useAllProducts } from '../use-settings';
import { RateLineSheet } from './rate-line-sheet';

type RateLine = RateCardValues['rateLines'][number];
const ALL = 'all';

const margin = (line: { readonly pricePaise: number; readonly costPaise: number }) =>
  line.pricePaise > 0
    ? `${(((line.pricePaise - line.costPaise) / line.pricePaise) * 100).toFixed(0)}%`
    : '—';

/** Every rate the engine prices with; add one here and it can be used anywhere, no code. */
export function RateLinesView({ settings }: { readonly settings: RateCardSettings }) {
  const card = settings.rates;
  const t = useTranslations('costing.lines');
  const kindT = useTranslations('costing.kinds');
  const [kind, setKind] = useState<RateKind | typeof ALL>(ALL);
  // The card as it was when the sheet opened: a reload meanwhile must not hide a clash.
  const [opened, setOpened] = useState<{
    readonly line: RateLine | null;
    readonly settings: RateCardSettings;
  } | null>(null);
  const products = useAllProducts();
  const visible = card.rateLines.filter((line) => kind === ALL || line.kind === kind);
  // A line linked to a product sells at the product's catalog price today, not the stored one.
  const live = withCatalogPrices(card as CostingCard, products.data ?? []).rateLines;
  const priceOf = (line: RateLine) => live.find((entry) => entry.key === line.key) ?? line;

  const usedIn = (line: RateLine) => {
    const uses = rateUses(card as CostingCard, line.key);
    if (uses.length === 0) return <span className="text-ink-faint">{t('unused')}</span>;
    if (uses.some((use) => use.site === null)) return t('everyJob');
    return t('sites', { count: new Set(uses.map((use) => use.site)).size });
  };

  // Cost plus margin never reads a typed price, so only the cost is shown.
  const byCost = card.pricing.mode === 'margin';
  const all: readonly TableColumn<RateLine>[] = [
    {
      key: 'rate',
      header: t('columns.rate'),
      primary: true,
      cell: (line) => (
        <span className="flex min-w-0 flex-col">
          <button
            type="button"
            onClick={() => setOpened({ line, settings })}
            className="oh-stretched-link truncate text-left type-body font-medium text-ink hover:text-accent"
          >
            {line.label}
          </button>
          <span className="flex items-center gap-2 font-mono text-[0.75rem] text-ink-faint">
            {line.key}
            {line.productId && <Badge variant="outline">{t('fromCatalog')}</Badge>}
            {!line.productId && line.steps?.length ? (
              <Badge variant="outline">{t('bySize')}</Badge>
            ) : null}
          </span>
        </span>
      ),
    },
    { key: 'kind', header: t('columns.kind'), cell: (line) => kindT(line.kind) },
    {
      key: 'price',
      header: t('columns.price'),
      align: 'end',
      cell: (line) => (
        <span className="whitespace-nowrap tabular-nums">
          {formatInr(priceOf(line).pricePaise)}
          <span className="text-ink-faint"> / {line.unit}</span>
        </span>
      ),
    },
    {
      key: 'cost',
      header: t('columns.cost'),
      align: 'end',
      hideOnPhone: !byCost,
      cell: (line) => (
        <span className="whitespace-nowrap text-ink-muted tabular-nums">
          {formatInr(priceOf(line).costPaise)}
          {byCost && <span className="text-ink-faint"> / {line.unit}</span>}
        </span>
      ),
    },
    {
      key: 'margin',
      header: t('columns.margin'),
      align: 'end',
      hideOnPhone: true,
      cell: (line) => <span className="font-mono text-ink-muted">{margin(priceOf(line))}</span>,
    },
    { key: 'used', header: t('columns.used'), cell: usedIn },
  ];
  const columns = byCost ? all.filter(({ key }) => key !== 'price' && key !== 'margin') : all;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <p className="max-w-2xl type-body-sm text-ink-muted">{t('intro')}</p>
        <Button
          variant="primary"
          leadingIcon={<Plus />}
          onClick={() => setOpened({ line: null, settings })}
        >
          {t('add')}
        </Button>
      </div>
      <Select
        value={kind}
        onValueChange={setKind}
        label={t('columns.kind')}
        className="sm:w-56"
        options={[
          { value: ALL, label: t('allKinds') },
          ...RATE_KINDS.filter((value) => card.rateLines.some((line) => line.kind === value)).map(
            (value) => ({ value, label: kindT(value) }),
          ),
        ]}
      />
      {visible.length === 0 ? (
        <EmptyState icon={<Ruler />} title={t('emptyTitle')} description={t('emptyBody')} />
      ) : (
        <ResponsiveTable
          caption={t('caption')}
          columns={columns}
          rows={visible}
          rowKey={(line) => line.key}
        />
      )}
      <RateLineSheet
        settings={opened?.settings ?? settings}
        open={opened !== null}
        line={opened?.line ?? null}
        onClose={() => setOpened(null)}
      />
    </div>
  );
}
