'use client';

import type { Lead, LeadTemperature } from '@oneohm/api-contracts';
import { Badge, cn } from '@oneohm/design-system/web';
import { Flame, Landmark, Snowflake, Thermometer } from 'lucide-react';
import { useTranslations } from 'next-intl';

/** Hot reads red, warm amber, cold blue: the design system's status tints. */
const TEMPERATURE_CLASSES: Readonly<Record<LeadTemperature, string>> = {
  hot: 'bg-overdue-tint text-overdue',
  warm: 'bg-at-risk-tint text-at-risk',
  cold: 'bg-waiting-tint text-waiting',
};

const TEMPERATURE_ICON = { hot: Flame, warm: Thermometer, cold: Snowflake } as const;

/** The lead's temperature as a small coloured tag (icon and word, never colour alone). */
export function TemperatureTag({ temperature }: { readonly temperature: LeadTemperature }) {
  const t = useTranslations('leads.interest.temperatures');
  const Icon = TEMPERATURE_ICON[temperature];
  return (
    <span
      className={cn(
        'inline-flex h-6 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 text-[0.75rem] font-medium',
        TEMPERATURE_CLASSES[temperature],
      )}
    >
      <Icon aria-hidden className="size-3" />
      {t(temperature)}
    </span>
  );
}

/** "Loan", with the bank when one was named. */
export function LoanTag({ bank }: { readonly bank: string | null }) {
  const t = useTranslations('leads.interest');
  return (
    <Badge variant="soft">
      <Landmark aria-hidden className="size-3" />
      {bank ? `${t('loanTag')} · ${bank}` : t('loanTag')}
    </Badge>
  );
}

/** Temperature and loan tags together; nothing when neither is set. */
export function LeadInterestTags({
  lead,
  withBank = false,
}: {
  readonly lead: Pick<Lead, 'temperature' | 'wantsLoan' | 'loanBank'>;
  readonly withBank?: boolean;
}) {
  if (!lead.temperature && !lead.wantsLoan) return null;
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {lead.temperature && <TemperatureTag temperature={lead.temperature} />}
      {lead.wantsLoan && <LoanTag bank={withBank ? (lead.loanBank?.name ?? null) : null} />}
    </span>
  );
}
