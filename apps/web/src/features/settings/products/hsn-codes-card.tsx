'use client';

import { Button, Card, CardHeader, Field, Input, useToast } from '@oneohm/design-system/web';
import { LINE_CATEGORIES, type LineCategory } from '@oneohm/domain';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { type FormEvent, useEffect, useId, useState } from 'react';
import { FormError } from '@/components/form-error';
import { UnsavedMark } from '@/components/unsaved-guard';
import { api, expectStatus } from '@/lib/api/api-client';
import { useApiForm } from '@/lib/forms/use-api-form';
import { SETTINGS_KEYS, useCompany } from '../use-settings';

type Codes = Partial<Record<LineCategory, string>>;

/**
 * QA bug 25: the HSN/SAC code each kind of quotation line prints on a tax invoice when its
 * product has none (structure, cables, installation and other rate-card lines).
 */
export function HsnCodesCard() {
  const t = useTranslations('settings.products.hsn');
  const categoryT = useTranslations('settings.products.categories');
  const settingsT = useTranslations('settings');
  const company = useCompany();
  const queryClient = useQueryClient();
  const toast = useToast();
  const form = useApiForm();
  const formId = useId();
  const [codes, setCodes] = useState<Codes>({});

  useEffect(() => {
    if (company.data) setCodes(company.data.hsnSacByCategory ?? {});
  }, [company.data]);

  if (!company.data) return null;
  const saved = company.data.hsnSacByCategory ?? {};
  const dirty = JSON.stringify(clean(codes)) !== JSON.stringify(clean(saved));

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await form.run(
      () =>
        expectStatus(api.catalog.updateCompany({ body: { hsnSacByCategory: clean(codes) } }), 200),
      (result) => {
        queryClient.setQueryData(SETTINGS_KEYS.company, result);
        toast({ title: settingsT('saved'), tone: 'success' });
      },
    );
  };

  return (
    <Card>
      <CardHeader title={t('title')} description={t('description')} />
      <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {LINE_CATEGORIES.map((category) => (
            <Field
              key={category}
              label={categoryT(category)}
              error={form.fieldErrors[`hsnSacByCategory.${category}`]}
            >
              <Input
                value={codes[category] ?? ''}
                inputMode="numeric"
                maxLength={8}
                className="font-mono"
                onChange={(event) =>
                  setCodes((current) => ({ ...current, [category]: event.target.value.trim() }))
                }
              />
            </Field>
          ))}
        </div>
        <UnsavedMark dirty={dirty} />
        <FormError message={form.error} />
        <div>
          <Button type="submit" variant="primary" disabled={!dirty} pending={form.pending}>
            {t('save')}
          </Button>
        </div>
      </form>
    </Card>
  );
}

/** Only filled codes are kept, in a stable order, so saving twice changes nothing. */
function clean(codes: Codes): Codes {
  return Object.fromEntries(
    LINE_CATEGORIES.flatMap((category) => {
      const code = codes[category]?.trim();
      return code ? [[category, code]] : [];
    }),
  );
}
