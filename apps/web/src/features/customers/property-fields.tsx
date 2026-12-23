'use client';

import type { Property, PropertyInput } from '@oneohm/api-contracts';
import { Checkbox, Field, Input, SegmentedControl } from '@oneohm/design-system/web';
import { SUBSIDY_CATEGORIES, type SubsidyCategory } from '@oneohm/domain';
import { useTranslations } from 'next-intl';
import { type ChangeEvent, type ReactNode, useState } from 'react';
import { AddressInput } from '@/features/maps/address-input';
import { DiscomOfficeFields, NO_DISCOM, readOffice } from './discom-office-fields';
import { GpsFields, readCoordinate, readLocationSource } from './gps-fields';
import { type AddressText, withPickedAddress } from './picked-address';
import { useSitePoint } from './use-site-point';

type Phase = 'single' | 'three' | 'unknown';

/**
 * The site and its electricity connection (PRD 3.2). Inputs carry `name`s so the parent
 * form reads everything with `readPropertyForm`; choices travel in hidden inputs.
 */
export function PropertyFields({
  initial,
  defaultCategory = 'individual',
  defaultCity,
  defaultLabel,
  defaultFloors,
  defaultPoint,
  errors,
}: {
  readonly initial?: Property | undefined;
  readonly defaultCategory?: SubsidyCategory;
  readonly defaultCity?: string | undefined;
  /** A second site starts unnamed, so it is not called Home like the first. */
  readonly defaultLabel?: string | undefined;
  /** Floors the customer already told us (a lead from WhatsApp). */
  readonly defaultFloors?: number | null | undefined;
  /** Where the customer's pin is, so the map opens there. */
  readonly defaultPoint?: { readonly latitude: number; readonly longitude: number } | undefined;
  /** Field messages keyed by property field name. */
  readonly errors: (field: string) => string | undefined;
}) {
  const t = useTranslations('customers.property');
  const categoryT = useTranslations('leads.category');
  const [category, setCategory] = useState<SubsidyCategory>(
    initial?.subsidyCategory ?? defaultCategory,
  );
  const [phase, setPhase] = useState<Phase>(initial?.phase ?? 'unknown');
  const [inSocietyName, setInSocietyName] = useState(initial?.meterInSocietyName ?? false);
  const text = (name: keyof Property) => {
    const value = initial?.[name];
    return value === null || value === undefined ? undefined : String(value);
  };
  const [address, setAddress] = useState<AddressText>({
    addressLine: text('addressLine') ?? '',
    city: text('city') ?? defaultCity ?? '',
    district: text('district') ?? defaultCity ?? '',
    state: text('state') ?? 'Maharashtra',
    pincode: text('pincode') ?? '',
  });
  const point = useSitePoint(initial, defaultPoint);
  const box = (name: keyof AddressText) => ({
    name,
    value: address[name],
    onChange: (event: ChangeEvent<HTMLInputElement>) =>
      setAddress((current) => ({ ...current, [name]: event.target.value })),
  });

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="subsidyCategory" value={category} />
      <input type="hidden" name="phase" value={phase} />
      <input type="hidden" name="meterInSocietyName" value={String(inSocietyName)} />
      <Group label={t('category')} wide error={errors('subsidyCategory')}>
        <SegmentedControl
          label={t('category')}
          size="sm"
          value={category}
          onValueChange={setCategory}
          options={SUBSIDY_CATEGORIES.map((value) => ({ value, label: categoryT(value) }))}
          className="self-start"
        />
      </Group>
      <Field label={t('label')} hint={t('labelHint')} required error={errors('label')}>
        <Input name="label" defaultValue={text('label') ?? defaultLabel ?? t('labelDefault')} />
      </Field>
      <Field label={t('floors')} hint={t('floorsHint')} error={errors('floors')}>
        <Input
          name="floors"
          type="number"
          min={0}
          max={40}
          defaultValue={text('floors') ?? String(defaultFloors ?? 1)}
        />
      </Field>
      <Field
        label={t('address')}
        hint={t('addressHint')}
        required
        error={errors('addressLine')}
        className="sm:col-span-2"
      >
        <AddressInput
          name="addressLine"
          value={address.addressLine}
          onChange={(addressLine) => setAddress((current) => ({ ...current, addressLine }))}
          onPick={(picked, place) => {
            setAddress((current) => withPickedAddress(current, picked, place));
            if (place?.point) point.offer(place.point);
          }}
        />
      </Field>
      <Field label={t('city')} required error={errors('city')}>
        <Input {...box('city')} />
      </Field>
      <Field label={t('district')} required error={errors('district')}>
        <Input {...box('district')} />
      </Field>
      <Field label={t('state')} required error={errors('state')}>
        <Input {...box('state')} />
      </Field>
      <Field label={t('pincode')} error={errors('pincode')}>
        <Input {...box('pincode')} inputMode="numeric" maxLength={6} />
      </Field>
      <GpsFields point={point} errors={errors} />
      {category === 'society' && (
        <Field label={t('households')} hint={t('householdsHint')} error={errors('households')}>
          <Input name="households" type="number" min={1} defaultValue={text('households')} />
        </Field>
      )}
      <p className="mt-2 type-overline text-ink-faint uppercase sm:col-span-2">{t('connection')}</p>
      <DiscomOfficeFields initial={initial} errors={errors} />
      <Field
        label={t('consumerNumber')}
        hint={t('consumerNumberHint')}
        error={errors('consumerNumber')}
      >
        <Input name="consumerNumber" defaultValue={text('consumerNumber')} />
      </Field>
      <Field label={t('meterHolder')} hint={t('meterHolderHint')} error={errors('meterHolderName')}>
        <Input name="meterHolderName" defaultValue={text('meterHolderName')} />
      </Field>
      <Field
        label={t('sanctionedLoad')}
        hint={t('sanctionedLoadHint')}
        error={errors('sanctionedLoadW')}
      >
        <Input
          name="sanctionedLoadKw"
          inputMode="decimal"
          defaultValue={
            initial?.sanctionedLoadW ? String(initial.sanctionedLoadW / 1000) : undefined
          }
        />
      </Field>
      <Group label={t('phase')} error={errors('phase')}>
        <SegmentedControl
          label={t('phase')}
          size="sm"
          value={phase}
          onValueChange={setPhase}
          options={(['single', 'three', 'unknown'] as const).map((value) => ({
            value,
            label: t(`phases.${value}`),
          }))}
          className="self-start"
        />
      </Group>
      {category === 'society' && (
        <div className="flex flex-col gap-1.5">
          <Checkbox
            checked={inSocietyName}
            onCheckedChange={setInSocietyName}
            label={t('meterInSocietyName')}
          />
          <FieldMessage message={errors('meterInSocietyName')} />
        </div>
      )}
    </div>
  );
}

function Group({
  label,
  wide,
  error,
  children,
}: {
  readonly label: string;
  readonly wide?: boolean;
  readonly error?: string | undefined;
  readonly children: ReactNode;
}) {
  return (
    <div className={`flex flex-col gap-1.5 ${wide ? 'sm:col-span-2' : ''}`}>
      <span className="type-label text-ink-muted">{label}</span>
      {children}
      <FieldMessage message={error} />
    </div>
  );
}

/** A field message under a control that is not wrapped in a `Field`. */
export function FieldMessage({ message }: { readonly message: string | undefined }) {
  if (!message) return null;
  return <p className="type-body-sm text-overdue">{message}</p>;
}

/** The property as the API expects it, from a form that holds `PropertyFields`. */
export function readPropertyForm(data: FormData): PropertyInput {
  const text = (name: string) => String(data.get(name) ?? '').trim();
  const orNull = (name: string) => text(name) || null;
  const whole = (name: string) => {
    const value = Number.parseInt(text(name), 10);
    return Number.isFinite(value) ? value : null;
  };
  const category = text('subsidyCategory') as SubsidyCategory;
  const load = text('sanctionedLoadKw').replace(',', '.');
  // Text that is not a size goes as 0, so the API answers with a message on the box.
  const loadW = /^\d+(\.\d+)?$/.test(load) ? Math.round(Number(load) * 1000) : 0;
  const phase = text('phase');
  const locationSource = readLocationSource(data);
  return {
    label: text('label'),
    addressLine: text('addressLine'),
    city: text('city'),
    district: text('district'),
    state: text('state') || 'Maharashtra',
    pincode: orNull('pincode'),
    subsidyCategory: category,
    households: category === 'society' ? whole('households') : null,
    discomId: text('discomId') === NO_DISCOM ? null : text('discomId'),
    discomOfficeId: readOffice(data),
    consumerNumber: orNull('consumerNumber'),
    meterHolderName: orNull('meterHolderName'),
    sanctionedLoadW: load ? loadW : null,
    phase: phase === 'single' || phase === 'three' ? phase : null,
    meterInSocietyName: category === 'society' ? text('meterInSocietyName') === 'true' : null,
    floors: whole('floors') ?? 1,
    latitude: readCoordinate(data, 'latitude'),
    longitude: readCoordinate(data, 'longitude'),
    ...(locationSource ? { locationSource } : {}),
  };
}
