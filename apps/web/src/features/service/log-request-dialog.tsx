'use client';

import type { ServiceTicket } from '@oneohm/api-contracts';
import {
  Button,
  Dialog,
  Field,
  Input,
  Select,
  Textarea,
  useToast,
} from '@oneohm/design-system/web';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type FormEvent, useId, useState } from 'react';
import { FormError } from '@/components/form-error';
import { api, expectStatus } from '@/lib/api/api-client';
import { formatPhone } from '@/lib/format/contact';
import { useApiForm } from '@/lib/forms/use-api-form';
import { useFoundChecks } from '@/lib/forms/use-found-checks';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import { SERVICE_KEY, useServiceCategories } from './use-service-desk';

const NONE = 'none';

/**
 * QA F1: the desk logs a request for a customer who phoned or walked in. It gets the same
 * service levels and owner as one raised in the app, and the customer gets a WhatsApp note.
 */
export function LogRequestDialog({
  open,
  onClose,
  onLogged,
}: {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly onLogged: (ticket: ServiceTicket) => void;
}) {
  const t = useTranslations('service.logRequest');
  const checkT = useTranslations('checks');
  const formId = useId();
  const toast = useToast();
  const queryClient = useQueryClient();
  const form = useApiForm();
  const [search, setSearch] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [projectId, setProjectId] = useState(NONE);
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [checks, setChecks] = useFoundChecks();
  const fieldError = (key: string) => checks[key] ?? form.fieldErrors[key];

  const term = useDebouncedValue(search.trim(), 300);
  const customers = useQuery({
    queryKey: ['customers', 'list', term],
    queryFn: () =>
      expectStatus(api.crm.listCustomers({ query: term ? { search: term } : {} }), 200),
    enabled: open,
  });
  const customer = useQuery({
    queryKey: ['customers', 'detail', customerId],
    queryFn: () => expectStatus(api.crm.getCustomer({ params: { id: customerId } }), 200),
    enabled: open && Boolean(customerId),
  });
  const categories = useServiceCategories(open);
  const pickable = (categories.data ?? []).filter((entry) => entry.active && !entry.system);

  const reset = () => {
    setSearch('');
    setCustomerId('');
    setProjectId(NONE);
    setCategory('');
    setDescription('');
    setChecks({});
    form.reset();
  };
  const close = () => {
    reset();
    onClose();
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (form.pending) return;
    const found: Record<string, string> = {};
    if (!customerId) found.customerId = t('pickCustomerFirst');
    if (!category) found.category = checkT('required');
    if (description.trim().length < 5) found.description = t('tellMore');
    setChecks(found);
    if (Object.keys(found).length > 0) {
      form.reset();
      return;
    }
    await form.run(
      () =>
        expectStatus(
          api.serviceDesk.logTicket({
            body: {
              customerId,
              projectId: projectId === NONE ? null : projectId,
              category,
              description: description.trim(),
            },
          }),
          201,
        ),
      async (ticket) => {
        await queryClient.invalidateQueries({ queryKey: SERVICE_KEY });
        toast({ tone: 'success', title: t('done', { name: ticket.customer.name }) });
        reset();
        onLogged(ticket);
      },
    );
  };

  const projects = customer.data?.projects ?? [];
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !next && close()}
      title={t('title')}
      description={t('description')}
      autoFocusField
      footer={
        <>
          <Button type="button" variant="quiet" onClick={close}>
            {t('cancel')}
          </Button>
          <Button type="submit" form={formId} variant="primary" pending={form.pending}>
            {t('submit')}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        <Field label={t('findCustomer')} className="sm:col-span-2">
          <Input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('searchCustomer')}
            leading={<Search aria-hidden className="size-4" />}
          />
        </Field>
        <Field label={t('customer')} required error={fieldError('customerId')}>
          <Select
            value={customerId || undefined}
            onValueChange={(id) => {
              setCustomerId(id);
              setProjectId(NONE);
            }}
            placeholder={t('pickCustomer')}
            options={(customers.data ?? []).slice(0, 30).map((row) => ({
              value: row.id,
              label: row.name,
              description: formatPhone(row.phone),
            }))}
          />
        </Field>
        <Field label={t('project')} hint={t('projectHint')} error={fieldError('projectId')}>
          <Select
            value={projectId}
            disabled={!customerId}
            onValueChange={setProjectId}
            options={[
              { value: NONE, label: t('noProject') },
              ...projects.map((project) => ({
                value: project.id,
                label: `${project.code} · ${project.name}`,
              })),
            ]}
          />
        </Field>
        <Field
          label={t('category')}
          required
          error={fieldError('category')}
          className="sm:col-span-2"
        >
          <Select
            value={category || undefined}
            onValueChange={setCategory}
            placeholder={t('pickCategory')}
            options={pickable.map((entry) => ({ value: entry.key, label: entry.label }))}
          />
        </Field>
        <Field
          label={t('problem')}
          hint={t('problemHint')}
          required
          error={fieldError('description')}
          className="sm:col-span-2"
        >
          <Textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={4}
            maxLength={2000}
          />
        </Field>
        <div className="sm:col-span-2">
          <FormError message={form.error} />
        </div>
      </form>
    </Dialog>
  );
}
