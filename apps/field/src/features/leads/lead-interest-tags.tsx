import type { Lead, LeadTemperature } from '@oneohm/api-contracts';
import { StatusPill, type Tone } from '@oneohm/mobile-ui';
import { LEAD_INTEREST } from '@/copy/lead-interest';

/** Hot reads red, warm amber, cold blue. */
export const TEMPERATURE_TONE: Readonly<Record<LeadTemperature, Tone>> = {
  hot: 'overdue',
  warm: 'atRisk',
  cold: 'waiting',
};

/** The lead's temperature and "Loan" pills; nothing when neither is set. */
export function InterestPills({
  lead,
  size = 'sm',
}: {
  readonly lead: Pick<Lead, 'temperature' | 'wantsLoan'>;
  readonly size?: 'sm' | 'md';
}) {
  return (
    <>
      {lead.temperature ? (
        <StatusPill
          tone={TEMPERATURE_TONE[lead.temperature]}
          label={LEAD_INTEREST.temperatures[lead.temperature]}
          size={size}
        />
      ) : null}
      {lead.wantsLoan ? (
        <StatusPill tone="neutral" label={LEAD_INTEREST.loanTag} size={size} />
      ) : null}
    </>
  );
}
