'use client';

import type { Product } from '@oneohm/api-contracts';
import {
  Badge,
  Button,
  EmptyState,
  Input,
  ResponsiveTable,
  Select,
  StatusPill,
  Switch,
  type TableColumn,
} from '@oneohm/design-system/web';
import { LINE_CATEGORIES, type LineCategory } from '@oneohm/domain';
import { formatInr } from '@oneohm/shared';
import { Package, Plus, Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { ListSkeleton, LoadError } from '@/components/query-state';
import { StarterNotice } from '../starter-notice';
import { useAllProducts } from '../use-settings';
import { HsnCodesCard } from './hsn-codes-card';
import { ProductDialog } from './product-dialog';
import { filterProducts, missingCosts, productRating } from './product-list';

/** The seed marks its placeholder products with this brand. */
const STARTER_BRAND = 'Starter catalog';
const ALL = 'all';

function margin(product: Product): string {
  // No cost yet (e.g. imported from the old app): a margin would read a false 100 %.
  if (product.pricePaise === 0 || product.costPaise === 0) return '—';
  const share = (product.pricePaise - product.costPaise) / product.pricePaise;
  return `${(share * 100).toFixed(1)}%`;
}

/** Every product quotations can use, with prices, cost and margin. */
export function ProductsPanel() {
  const t = useTranslations('settings.products');
  const settingsT = useTranslations('settings.starter');
  const products = useAllProducts();
  const [category, setCategory] = useState<LineCategory | typeof ALL>(ALL);
  const [showArchived, setShowArchived] = useState(false);
  const [costMissing, setCostMissing] = useState(false);
  const [text, setText] = useState('');
  const [editing, setEditing] = useState<Product | null>(null);
  const [adding, setAdding] = useState(false);

  const all = products.data ?? [];
  const starterCount = all.filter(
    (product) => product.active && product.brand === STARTER_BRAND,
  ).length;
  const present = LINE_CATEGORIES.filter((value) =>
    all.some((product) => product.category === value),
  );
  const visible = filterProducts(all, { text, category, archived: showArchived, costMissing });
  const filtered = text.trim() !== '' || costMissing;

  const columns: readonly TableColumn<Product>[] = [
    {
      key: 'product',
      header: t('columns.product'),
      primary: true,
      cell: (product) => (
        <span className="flex min-w-0 flex-col">
          <button
            type="button"
            onClick={() => setEditing(product)}
            className="oh-stretched-link truncate text-left type-body font-medium text-ink hover:text-accent"
          >
            {product.name}
          </button>
          <span className="truncate font-mono text-[0.75rem] text-ink-faint">
            {[product.brand, product.sku, product.modelNumber].filter(Boolean).join(' · ')}
          </span>
          {product.description && (
            <span className="truncate type-body-sm text-ink-muted">{product.description}</span>
          )}
        </span>
      ),
    },
    {
      key: 'category',
      header: t('columns.category'),
      cell: (product) => (
        <span className="inline-flex flex-wrap items-center gap-1.5">
          {t(`categories.${product.category}`)}
          {product.category === 'panel' && (
            <Badge variant={product.dcr ? 'energy' : 'outline'}>
              {product.dcr ? t('dcr') : t('nonDcr')}
            </Badge>
          )}
        </span>
      ),
    },
    {
      key: 'rating',
      header: t('columns.rating'),
      cell: (product) => productRating(product, (value) => t(`phaseShort.${value}`)),
      align: 'end',
    },
    {
      key: 'price',
      header: t('columns.price'),
      align: 'end',
      cell: (product) => <span className="tabular-nums">{formatInr(product.pricePaise)}</span>,
    },
    {
      key: 'cost',
      header: t('columns.cost'),
      align: 'end',
      hideOnPhone: true,
      cell: (product) => (
        <span className="text-ink-muted tabular-nums">
          {product.costPaise === 0 ? t('costNotSet') : formatInr(product.costPaise)}
        </span>
      ),
    },
    {
      key: 'margin',
      header: t('columns.margin'),
      align: 'end',
      // A product sold below its cost loses money on every quotation: show it in red.
      cell: (product) => (
        <span
          className={`font-mono ${product.costPaise > product.pricePaise && product.pricePaise > 0 ? 'text-overdue' : 'text-ink-muted'}`}
        >
          {margin(product)}
        </span>
      ),
    },
    {
      key: 'status',
      header: t('columns.status'),
      cell: (product) => (
        <StatusPill
          tone={product.active ? 'onTrack' : 'neutral'}
          label={product.active ? t('active') : t('archived')}
          size="sm"
        />
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {starterCount > 0 && (
        <StarterNotice>{settingsT('products', { count: starterCount })}</StarterNotice>
      )}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <p className="max-w-2xl type-body text-ink-muted">{t('intro')}</p>
        <Button variant="primary" leadingIcon={<Plus />} onClick={() => setAdding(true)}>
          {t('add')}
        </Button>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="sm:w-72">
          <Input
            type="search"
            aria-label={t('search')}
            placeholder={t('search')}
            value={text}
            leading={<Search />}
            onChange={(event) => setText(event.target.value)}
          />
        </div>
        <Select
          value={category}
          onValueChange={setCategory}
          options={[
            { value: ALL, label: t('all') },
            ...present.map((value) => ({ value, label: t(`categories.${value}`) })),
          ]}
          label={t('columns.category')}
          className="sm:w-56"
        />
        <Switch
          checked={costMissing}
          onCheckedChange={setCostMissing}
          label={t('costMissing', { count: missingCosts(all) })}
        />
        <Switch
          checked={showArchived}
          onCheckedChange={setShowArchived}
          label={t('showArchived')}
          className="sm:ml-auto"
        />
      </div>
      {products.isPending && <ListSkeleton label={t('loading')} />}
      {products.isError && <LoadError error={products.error} onRetry={() => products.refetch()} />}
      {products.data && visible.length === 0 && (
        <EmptyState
          icon={<Package />}
          title={filtered ? t('noMatch') : t('emptyTitle')}
          description={filtered ? undefined : t('emptyBody')}
        />
      )}
      {visible.length > 0 && (
        <ResponsiveTable
          caption={t('caption')}
          columns={columns}
          rows={visible}
          rowKey={(product) => product.id}
        />
      )}
      <HsnCodesCard />
      <ProductDialog
        open={adding || editing !== null}
        product={editing}
        onClose={() => {
          setAdding(false);
          setEditing(null);
        }}
      />
    </div>
  );
}
