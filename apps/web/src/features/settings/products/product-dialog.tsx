'use client';

import type { Product } from '@oneohm/api-contracts';
import { Button, Dialog, Switch, useToast } from '@oneohm/design-system/web';
import { productWarnings } from '@oneohm/domain';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { type FormEvent, useEffect, useId, useState } from 'react';
import { FormError } from '@/components/form-error';
import { useLeaveGuard } from '@/components/leave-guard';
import { SaveWarnings } from '@/components/save-warnings';
import { api, expectStatus } from '@/lib/api/api-client';
import { hasUnsaved } from '@/lib/forms/unsaved';
import { useApiForm } from '@/lib/forms/use-api-form';
import { SETTINGS_KEYS, useAllProducts } from '../use-settings';
import { ProductBasicFields } from './product-basic-fields';
import { CategoryFields } from './product-category-fields';
import { ProductDatasheet } from './product-datasheet';
import {
  BLANK_DRAFT,
  createBody,
  draftFrom,
  draftProblems,
  type ProductDraft,
  updateBody,
  warnedDraft,
} from './product-draft';
import { ProductPriceFields } from './product-price-fields';
import { warningMessages } from './product-warning-text';
import { saveStep } from './save-step';

const NOTHING_SHOWN = { text: null as string | null, at: 0 };

/**
 * Add or edit one catalog product; `product` null with `open` adds. Save names every
 * missing box at once, then asks once about anything unusual, then saves.
 */
export function ProductDialog({
  open,
  product,
  onClose,
}: {
  readonly open: boolean;
  readonly product: Product | null;
  readonly onClose: () => void;
}) {
  const dialogT = useTranslations('settings.products.dialog');
  const warningT = useTranslations('settings.products.dialog.warnings');
  const settingsT = useTranslations('settings');
  const statesT = useTranslations('states');
  const formId = useId();
  const toast = useToast();
  const queryClient = useQueryClient();
  const form = useApiForm();
  const all = useAllProducts().data ?? [];
  const [opened, setOpened] = useState(BLANK_DRAFT);
  const [draft, setDraft] = useState(BLANK_DRAFT);
  const [problems, setProblems] = useState<Readonly<Record<string, string>>>({});
  const [shown, setShown] = useState(NOTHING_SHOWN);
  const { reset, code } = form;

  // The dialog stays mounted between products: nothing of the last one may be left.
  useEffect(() => {
    if (!open) return;
    const start = product ? draftFrom(product) : BLANK_DRAFT;
    setOpened(start);
    setDraft(start);
    setProblems({});
    setShown(NOTHING_SHOWN);
    reset();
  }, [open, product, reset]);

  useEffect(() => {
    if (code === 'stale') void queryClient.invalidateQueries({ queryKey: SETTINGS_KEYS.products });
  }, [code, queryClient]);

  const { requestClose, guard } = useLeaveGuard({
    dirty: hasUnsaved(draft, opened),
    busy: form.pending,
    open,
    onClose,
  });

  const set = <K extends keyof ProductDraft>(key: K, value: ProductDraft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setProblems(({ [key]: _fixed, ...rest }) => rest);
  };
  const boxes = { draft, set, errors: { ...form.fieldErrors, ...problems }, product };
  const warnings = productWarnings(warnedDraft(draft, product), all);
  const warningText = warnings.length > 0 ? JSON.stringify(warnings) : '';
  const asking = warningText !== '' && warningText === shown.text;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const found = draftProblems(draft);
    const now = Date.now();
    const step = saveStep({
      problems: Object.keys(found).length,
      warnings: warningText,
      shown: shown.text,
      shownAt: shown.at,
      now,
    });
    if (step === 'wait') return;
    setProblems(found);
    if (step !== 'save') reset();
    if (step === 'warn') setShown({ text: warningText, at: now });
    if (step === 'save') await save();
  };

  const save = () =>
    form.run(
      () =>
        product
          ? expectStatus(
              api.catalog.updateProduct({
                params: { id: product.id },
                body: updateBody(draft, product),
              }),
              200,
            )
          : expectStatus(api.catalog.createProduct({ body: createBody(draft) }), 201),
      async (saved) => {
        // At once, so reopening the product never looks like a clash with this save.
        queryClient.setQueryData<Product[]>(SETTINGS_KEYS.products, (rows) =>
          rows?.map((row) => (row.id === saved.id ? saved : row)),
        );
        // The builder and other pickers keep their own product lists under ['catalog'].
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: SETTINGS_KEYS.products }),
          queryClient.invalidateQueries({ queryKey: ['catalog'] }),
        ]);
        const name = { name: saved.name };
        toast({
          title: product ? dialogT('updated', name) : dialogT('created', name),
          tone: 'success',
        });
        onClose();
      },
    );

  const error = code === 'stale' ? dialogT('stale') : form.error;
  const saveLabel = product ? settingsT('save') : dialogT('create');
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !next && requestClose()}
      title={product ? dialogT('editTitle') : dialogT('createTitle')}
      size="lg"
      autoFocusField
      footer={
        <Button type="submit" form={formId} variant="primary" pending={form.pending}>
          {asking ? statesT('saveAnyway') : saveLabel}
        </Button>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-5">
        <ProductBasicFields
          {...boxes}
          onCategory={(next) => {
            setDraft(next);
            setProblems({});
            reset();
          }}
        />
        <CategoryFields {...boxes} />
        <ProductPriceFields {...boxes} />
        <ProductDatasheet product={product} />
        <Switch
          checked={draft.active}
          onCheckedChange={(value) => set('active', value)}
          label={dialogT('active')}
        />
        <SaveWarnings messages={asking ? warningMessages(warnings, warningT) : []} />
        <FormError message={Object.keys(problems).length > 0 ? statesT('checkBoxes') : error} />
      </form>
      {guard}
    </Dialog>
  );
}
