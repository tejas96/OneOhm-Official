'use client';

import type { RateCardSettings, RateCardValues } from '@oneohm/api-contracts';
import {
  Button,
  Dialog,
  Field,
  Input,
  SegmentedControl,
  Select,
  Sheet,
} from '@oneohm/design-system/web';
import {
  type CostingCard,
  MATERIAL_KINDS,
  productFitsRate,
  RATE_KINDS,
  rateUses,
} from '@oneohm/domain';
import { useTranslations } from 'next-intl';
import { type FormEvent, useEffect, useId, useState } from 'react';
import { FormError } from '@/components/form-error';
import { useLeaveGuard } from '@/components/leave-guard';
import { UnitSelect } from '@/components/unit-select';
import { hasUnsaved } from '@/lib/forms/unsaved';
import { useAllProducts } from '../use-settings';
import { type LineDraft, RateLinePrice } from './rate-line-price';
import { keyFor, useCardSaver } from './use-card-saver';

type RateLine = RateCardValues['rateLines'][number];

const BLANK: LineDraft = {
  key: '',
  label: '',
  kind: 'structure',
  unit: 'nos',
  pricePaise: null,
  costPaise: null,
  tax: 'goods',
  productId: null,
};

/**
 * Add or edit one rate line; `line` null with `open` adds. `settings` is the card as it was
 * when the sheet opened.
 */
export function RateLineSheet({
  settings,
  open,
  line,
  onClose,
}: {
  readonly settings: RateCardSettings;
  readonly open: boolean;
  readonly line: RateLine | null;
  readonly onClose: () => void;
}) {
  const t = useTranslations('costing.lines.sheet');
  const kindT = useTranslations('costing.kinds');
  const commonT = useTranslations('costing.common');
  const formId = useId();
  const products = useAllProducts();
  const card = settings.rates;
  const byCost = card.pricing.mode === 'margin';
  const { save, form, sheetError, dialog } = useCardSaver();
  const [draft, setDraft] = useState<LineDraft>(BLANK);
  const [noPrice, setNoPrice] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { reset } = form;

  useEffect(() => {
    if (!open) return;
    setDraft(line ?? BLANK);
    setDeleting(false);
    setNoPrice(false);
    reset();
  }, [open, line, reset]);

  const index = line
    ? card.rateLines.findIndex((entry) => entry.key === line.key)
    : card.rateLines.length;
  const error = (field: string) =>
    field === 'pricePaise' && noPrice
      ? t('priceMissing')
      : form.fieldErrors[`rateLines.${index}.${field}`];
  const stock = MATERIAL_KINDS.includes(draft.kind);
  const productOf = (id: string | null) => products.data?.find((entry) => entry.id === id);
  const product = productOf(draft.productId);
  const set = <K extends keyof LineDraft>(key: K, value: LineDraft[K]) => {
    if (key === 'pricePaise') setNoPrice(false);
    setDraft((current) => {
      const next = { ...current, [key]: value };
      // Another kind or unit: a product that no longer fits is not kept.
      const linked = productOf(next.productId);
      const dropped = key !== 'productId' && linked && productFitsRate(next, linked) !== 'ok';
      return dropped ? { ...next, productId: null } : next;
    });
  };
  const { requestClose, guard } = useLeaveGuard({
    dirty: hasUnsaved(draft, line ?? BLANK),
    busy: form.pending,
    open,
    onClose,
  });
  const uses = line ? rateUses(card as CostingCard, line.key).length : 0;

  const persist = async (rateLines: RateLine[]) => {
    if (await save({ ...card, rateLines }, settings)) onClose();
  };
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const linked = stock && product !== undefined;
    if (!linked && !byCost && draft.pricePaise === null) {
      setNoPrice(true);
      return;
    }
    const next = {
      ...draft,
      productId: stock ? draft.productId : null,
      // With a product its catalog price applies; these are never read.
      pricePaise: draft.pricePaise ?? 0,
      costPaise: draft.costPaise ?? 0,
      steps: linked || !draft.steps?.length ? undefined : draft.steps,
    };
    if (line) {
      await persist(card.rateLines.map((entry) => (entry.key === line.key ? next : entry)));
      return;
    }
    const key = keyFor(
      next.label,
      card.rateLines.map((entry) => entry.key),
    );
    await persist([...card.rateLines, { ...next, key }]);
  };

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => !next && requestClose()}
      title={line ? t('editTitle') : t('addTitle')}
      description={t('description')}
      autoFocusField
      footer={
        <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
          <FormError message={sheetError} />
          {line && (
            <Button
              variant="danger"
              disabled={uses > 0}
              pending={form.pending}
              onClick={() => setDeleting(true)}
            >
              {t('delete')}
            </Button>
          )}
          <Button
            variant="primary"
            type="submit"
            form={formId}
            pending={form.pending}
            className="sm:ml-auto"
          >
            {commonT('save')}
          </Button>
        </div>
      }
    >
      <form
        id={formId}
        onSubmit={submit}
        noValidate
        className="flex flex-col gap-5 px-5 py-6 sm:px-6"
      >
        <Field label={t('label')} hint={t('labelHint')} error={error('label')} required>
          <Input value={draft.label} onChange={(event) => set('label', event.target.value)} />
        </Field>
        <Field label={t('kind')} hint={t('kindHint')}>
          <Select
            value={draft.kind}
            onValueChange={(kind) => set('kind', kind)}
            options={RATE_KINDS.map((value) => ({ value, label: kindT(value) }))}
          />
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label={t('unit')} hint={t('unitHint')} error={error('unit')} required>
            <UnitSelect
              value={draft.unit}
              onValueChange={(unit) => set('unit', unit)}
              label={t('unit')}
            />
          </Field>
          <Field label={t('tax')} hint={card.solarGst ? t('taxUnused') : undefined}>
            <SegmentedControl
              label={t('tax')}
              value={draft.tax}
              onValueChange={(tax) => set('tax', tax)}
              options={[
                { value: 'goods', label: t('goods') },
                { value: 'service', label: t('service') },
              ]}
              className="w-full [&>*]:flex-1"
            />
          </Field>
        </div>
        <RateLinePrice
          draft={draft}
          set={set}
          stock={stock}
          product={product}
          products={products.data ?? []}
          byCost={byCost}
          error={error}
        />
        {uses > 0 && <p className="type-body-sm text-ink-faint">{t('inUse', { count: uses })}</p>}
      </form>
      <Dialog
        open={deleting && line !== null}
        onOpenChange={setDeleting}
        title={t('deleteTitle', { label: line?.label ?? '' })}
        size="sm"
        footer={
          <>
            <Button variant="quiet" onClick={() => setDeleting(false)}>
              {t('keep')}
            </Button>
            <Button
              variant="danger"
              pending={form.pending}
              onClick={async () => {
                setDeleting(false);
                if (line) await persist(card.rateLines.filter((entry) => entry.key !== line.key));
              }}
            >
              {t('delete')}
            </Button>
          </>
        }
      >
        <p className="type-body-sm text-ink-muted">{t('deleteBody')}</p>
      </Dialog>
      {dialog}
      {guard}
    </Sheet>
  );
}
