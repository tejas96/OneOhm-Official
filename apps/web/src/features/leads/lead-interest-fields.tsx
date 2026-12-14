'use client';

import { LEAD_TEMPERATURES, type LeadTemperature, type LoanBankInput } from '@oneohm/api-contracts';
import { Button, Field, Input, SegmentedControl, Select, Switch } from '@oneohm/design-system/web';
import { useTranslations } from 'next-intl';
import { useLenders } from '@/features/finance/use-finance';

/** The "Other bank" choice: the bank's name is typed in. */
export const OTHER_BANK = 'other';

/** The bank picked: a lending partner's id, "other" with a typed name, or none yet. */
export interface BankChoice {
  readonly partnerId: string | undefined;
  readonly name: string;
}

export interface LeadInterest {
  readonly temperature: LeadTemperature | null;
  readonly wantsLoan: boolean;
  readonly bank: BankChoice;
}

export const NO_INTEREST: LeadInterest = {
  temperature: null,
  wantsLoan: false,
  bank: { partnerId: undefined, name: '' },
};

/** The bank as the API takes it; null when none is picked or the typed name is blank. */
export function bankInput(bank: BankChoice): LoanBankInput | null {
  if (bank.partnerId === OTHER_BANK) return bank.name.trim() ? { name: bank.name.trim() } : null;
  return bank.partnerId ? { partnerId: bank.partnerId } : null;
}

/** The temperature and loan part of a create body. */
export function interestBody(interest: LeadInterest) {
  return {
    temperature: interest.temperature,
    wantsLoan: interest.wantsLoan,
    loanBank: interest.wantsLoan ? bankInput(interest.bank) : null,
  };
}

/** Hot, warm or cold; nothing is chosen until sales judges it, and Clear unsets it. */
export function TemperaturePicker({
  value,
  onChange,
  disabled = false,
}: {
  readonly value: LeadTemperature | null;
  readonly onChange: (value: LeadTemperature | null) => void;
  readonly disabled?: boolean;
}) {
  const t = useTranslations('leads.interest');
  return (
    <div className="flex flex-wrap items-center gap-2">
      <SegmentedControl
        label={t('temperature')}
        size="sm"
        // No segment is selected while the lead has no temperature.
        value={(value ?? '') as LeadTemperature}
        onValueChange={(next) => !disabled && onChange(next)}
        options={LEAD_TEMPERATURES.map((option) => ({
          value: option,
          label: t(`temperatures.${option}`),
        }))}
      />
      {value && !disabled && (
        <Button variant="quiet" size="sm" onClick={() => onChange(null)}>
          {t('temperatureClear')}
        </Button>
      )}
    </div>
  );
}

/** The bank list from Settings → Lending partners, plus "Other bank" to type one in. */
export function BankPicker({
  bank,
  onBank,
  error,
  disabled = false,
}: {
  readonly bank: BankChoice;
  readonly onBank: (bank: BankChoice) => void;
  readonly error?: string | undefined;
  readonly disabled?: boolean;
}) {
  const t = useTranslations('leads.interest');
  const lenders = useLenders();
  const active = (lenders.data ?? []).filter(
    (entry) => entry.active || entry.id === bank.partnerId,
  );
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label={t('bank')} error={error}>
        <Select
          value={bank.partnerId}
          onValueChange={(partnerId) => onBank({ ...bank, partnerId })}
          placeholder={t('bankChoose')}
          disabled={disabled}
          options={[
            ...active.map((entry) => ({ value: entry.id, label: entry.name })),
            { value: OTHER_BANK, label: t('bankOther') },
          ]}
        />
      </Field>
      {bank.partnerId === OTHER_BANK && (
        <Field label={t('bankName')}>
          <Input
            value={bank.name}
            maxLength={120}
            disabled={disabled}
            onChange={(event) => onBank({ ...bank, name: event.target.value })}
          />
        </Field>
      )}
    </div>
  );
}

/** Temperature, "Wants a loan" and its bank, for the New lead form. */
export function LeadInterestFields({
  value,
  onChange,
  errors,
}: {
  readonly value: LeadInterest;
  readonly onChange: (value: LeadInterest) => void;
  readonly errors: (field: string) => string | undefined;
}) {
  const t = useTranslations('leads.interest');
  return (
    <div className="flex flex-col gap-3 sm:col-span-2">
      <div className="flex flex-col gap-1.5">
        <span className="type-label text-ink-muted">{t('temperature')}</span>
        <TemperaturePicker
          value={value.temperature}
          onChange={(temperature) => onChange({ ...value, temperature })}
        />
      </div>
      <Switch
        checked={value.wantsLoan}
        onCheckedChange={(wantsLoan) => onChange({ ...value, wantsLoan })}
        label={t('wantsLoan')}
        description={t('wantsLoanHint')}
      />
      {value.wantsLoan && (
        <BankPicker
          bank={value.bank}
          onBank={(bank) => onChange({ ...value, bank })}
          error={errors('loanBank')}
        />
      )}
    </div>
  );
}
