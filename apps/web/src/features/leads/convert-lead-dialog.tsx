'use client';

import type { LeadDetail, PropertyInput } from '@oneohm/api-contracts';
import {
  Button,
  Dialog,
  Field,
  Input,
  SegmentedControl,
  useToast,
} from '@oneohm/design-system/web';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CircleAlert } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { type FormEvent, useRef, useState } from 'react';
import {
  CustomerGroupField,
  useNewCustomerGroup,
} from '@/features/customer-groups/customer-group-field';
import {
  FieldMessage,
  PropertyFields,
  readPropertyForm,
} from '@/features/customers/property-fields';
import { api, expectStatus } from '@/lib/api/api-client';
import { ApiError, describeError } from '@/lib/api/api-error';
import { useRevealError } from '@/lib/forms/use-reveal-error';
import { ExistingSitePicker, NEW_SITE, useMatchedSites } from './existing-site-picker';
import { leadKeys } from './lead-labels';

type Kind = 'individual' | 'organization';
type ConvertBody = { kind: Kind; aadhaar?: string } & (
  | { property: PropertyInput }
  | { propertyId: string }
);

/**
 * Turns the lead into a customer (matched by phone, never duplicated) with the site's
 * property and electricity connection, ready for a quotation.
 */
export function ConvertLeadDialog({
  lead,
  open,
  onOpenChange,
}: {
  readonly lead: LeadDetail;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations('leads.convert');
  const toast = useToast();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [kind, setKind] = useState<Kind>(
    lead.subsidyCategory === 'individual' ? 'individual' : 'organization',
  );
  const [error, setError] = useState<ApiError | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  useRevealError(formRef, error);
  const sites = useMatchedSites(lead, open);
  const [site, setSite] = useState<string>(NEW_SITE);
  const group = useNewCustomerGroup(open);
  const convert = useMutation({
    mutationFn: (body: ConvertBody) =>
      expectStatus(api.crm.convertLead({ params: { id: lead.id }, body }), 201),
    onSuccess: async (result) => {
      await group.saveFor(result.customerId);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: leadKeys.all }),
        queryClient.invalidateQueries({ queryKey: ['customers'] }),
      ]);
      onOpenChange(false);
      toast({
        tone: 'success',
        title: t('done', { name: lead.name }),
        action: {
          label: t('createQuotation'),
          onSelect: () =>
            router.push(`/quotations/new?propertyId=${result.propertyId}&leadId=${lead.id}`),
        },
      });
    },
    onError: (caught) =>
      setError(
        caught instanceof ApiError ? caught : new ApiError(0, describeError(caught), undefined, {}),
      ),
  });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (convert.isPending) return;
    setError(null);
    const data = new FormData(event.currentTarget);
    const aadhaar = String(data.get('aadhaar') ?? '').trim();
    const extra = { kind, ...(aadhaar ? { aadhaar } : {}) };
    convert.mutate(
      site === NEW_SITE
        ? { ...extra, property: readPropertyForm(data) }
        : { ...extra, propertyId: site },
    );
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setError(null);
        onOpenChange(next);
      }}
      title={t('title')}
      description={t('description', { name: lead.name })}
      size="lg"
      autoFocusField
      footer={
        <>
          <Button variant="quiet" onClick={() => onOpenChange(false)}>
            {t('cancel')}
          </Button>
          <Button type="submit" form="lead-convert" variant="primary" pending={convert.isPending}>
            {t('submit')}
          </Button>
        </>
      }
    >
      <form
        ref={formRef}
        id="lead-convert"
        onSubmit={submit}
        className="flex flex-col gap-5 py-1"
        noValidate
      >
        {error && (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-lg bg-overdue-tint px-3.5 py-3 type-body-sm text-overdue"
          >
            <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
            {error.message}
          </p>
        )}
        <div className="flex flex-col gap-1.5">
          <span className="type-label text-ink-muted">{t('kind')}</span>
          <SegmentedControl
            label={t('kind')}
            size="sm"
            value={kind}
            onValueChange={setKind}
            options={(['individual', 'organization'] as const).map((value) => ({
              value,
              label: t(`kinds.${value}`),
            }))}
            className="self-start"
          />
          <FieldMessage message={error?.fieldErrors.kind} />
        </div>
        <Field label={t('aadhaar')} hint={t('aadhaarHint')} error={error?.fieldErrors.aadhaar}>
          <Input
            name="aadhaar"
            inputMode="numeric"
            autoComplete="off"
            maxLength={14}
            className="font-mono sm:max-w-xs"
          />
        </Field>
        <CustomerGroupField choice={group} />
        <ExistingSitePicker lead={lead} sites={sites} value={site} onValueChange={setSite} />
        <FieldMessage message={error?.fieldErrors.propertyId ?? error?.fieldErrors.property} />
        {site === NEW_SITE && (
          <PropertyFields
            defaultCategory={lead.subsidyCategory}
            defaultCity={lead.city}
            defaultFloors={lead.floors}
            defaultPoint={
              lead.latitude != null && lead.longitude != null
                ? { latitude: lead.latitude, longitude: lead.longitude }
                : undefined
            }
            errors={(field) => error?.fieldErrors[`property.${field}`]}
          />
        )}
      </form>
    </Dialog>
  );
}
