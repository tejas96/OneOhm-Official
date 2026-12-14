import {
  LEAD_TEMPERATURES,
  type LeadDetail,
  type LeadTemperature,
  type LoanBankInput,
} from '@oneohm/api-contracts';
import { ChoiceChips, Field, Input, unwrap } from '@oneohm/mobile-ui';
import { useQuery } from '@tanstack/react-query';
import { View } from 'react-native';
import { api } from '@/api/api';
import { LEAD_INTEREST } from '@/copy/lead-interest';

const NONE = 'none';
const OTHER = 'other';

/** Temperature, loan interest and the bank as the form holds them. */
export interface LeadInterest {
  readonly temperature: LeadTemperature | null;
  readonly wantsLoan: boolean;
  /** A lending partner's id, "other" with `bankName`, or null when not chosen. */
  readonly bankId: string | null;
  readonly bankName: string;
}

export const NO_INTEREST: LeadInterest = {
  temperature: null,
  wantsLoan: false,
  bankId: null,
  bankName: '',
};

/** The form values for a saved lead. */
export function interestOf(lead: LeadDetail): LeadInterest {
  const bank = lead.loanBank;
  return {
    temperature: lead.temperature,
    wantsLoan: lead.wantsLoan,
    bankId: bank ? (bank.partnerId ?? OTHER) : null,
    bankName: bank && !bank.partnerId ? bank.name : '',
  };
}

function bankInput(value: LeadInterest): LoanBankInput | null {
  if (!value.wantsLoan || !value.bankId) return null;
  if (value.bankId !== OTHER) return { partnerId: value.bankId };
  return value.bankName.trim() ? { name: value.bankName.trim() } : null;
}

/** The temperature and loan part of a create or update body. */
export function interestBody(value: LeadInterest) {
  return { temperature: value.temperature, wantsLoan: value.wantsLoan, loanBank: bankInput(value) };
}

/** True when "Other bank" is picked but the name is too short to save. */
export const bankNameMissing = (value: LeadInterest) =>
  value.wantsLoan && value.bankId === OTHER && value.bankName.trim().length < 2;

/** Temperature chips, a Yes/No for the loan and, with Yes, the bank from the list or typed. */
export function LeadInterestFields({
  value,
  onChange,
  error,
}: {
  readonly value: LeadInterest;
  readonly onChange: (value: LeadInterest) => void;
  readonly error?: string | undefined;
}) {
  const lenders = useQuery({
    queryKey: ['lenders'],
    queryFn: () => unwrap(api.finance.listLenders()),
    enabled: value.wantsLoan,
    staleTime: 10 * 60_000,
  });
  const banks = (lenders.data ?? []).filter((entry) => entry.active || entry.id === value.bankId);
  return (
    <View style={{ gap: 16 }}>
      <Field label={LEAD_INTEREST.temperature}>
        <ChoiceChips
          kind="segmented"
          label={LEAD_INTEREST.temperature}
          choices={[NONE, ...LEAD_TEMPERATURES].map((option) => ({
            value: option,
            label: LEAD_INTEREST.temperatures[option as typeof NONE | LeadTemperature],
          }))}
          value={value.temperature ?? NONE}
          onChange={(next) =>
            onChange({ ...value, temperature: next === NONE ? null : (next as LeadTemperature) })
          }
        />
      </Field>
      <Field label={LEAD_INTEREST.wantsLoan}>
        <ChoiceChips
          kind="segmented"
          label={LEAD_INTEREST.wantsLoan}
          choices={[
            { value: 'no', label: LEAD_INTEREST.loanChoices.no },
            { value: 'yes', label: LEAD_INTEREST.loanChoices.yes },
          ]}
          value={value.wantsLoan ? 'yes' : 'no'}
          onChange={(next) => onChange({ ...value, wantsLoan: next === 'yes' })}
        />
      </Field>
      {value.wantsLoan ? (
        <Field label={LEAD_INTEREST.bank} error={value.bankId === OTHER ? undefined : error}>
          <ChoiceChips
            kind="wrap"
            label={LEAD_INTEREST.bank}
            choices={[
              ...banks.map((entry) => ({ value: entry.id, label: entry.name })),
              { value: OTHER, label: LEAD_INTEREST.bankOther },
            ]}
            value={value.bankId}
            onChange={(bankId) => onChange({ ...value, bankId })}
          />
        </Field>
      ) : null}
      {value.wantsLoan && value.bankId === OTHER ? (
        <Field label={LEAD_INTEREST.bankName} error={error}>
          <Input
            value={value.bankName}
            onChangeText={(bankName) => onChange({ ...value, bankName })}
            autoCapitalize="words"
            maxLength={120}
            invalid={Boolean(error)}
            accessibilityLabel={LEAD_INTEREST.bankName}
          />
        </Field>
      ) : null}
    </View>
  );
}
