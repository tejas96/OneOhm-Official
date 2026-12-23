'use client';

import type { Visit } from '@oneohm/api-contracts';
import { type PillTone, StatusPill } from '@oneohm/design-system/web';
import { useTranslations } from 'next-intl';

const TONE: Readonly<Record<Visit['status'], PillTone>> = {
  proposed: 'review',
  confirmed: 'done',
  done: 'done',
  cancelled: 'neutral',
  missed: 'atRisk',
};

/** One visit: its day and time, status, crew and what the customer said. */
export function VisitLine({ visit, label }: { readonly visit: Visit; readonly label: string }) {
  const t = useTranslations('visits');
  const crew = visit.crew.map((person) => person.name).join(', ');
  const note = visit.customerCannotAt
    ? t('cannot')
    : visit.customerConfirmedAt
      ? t('customerConfirmed')
      : null;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span className="type-body font-medium text-ink">
        {label}
        {visit.kind === 'inspection' || visit.kind === 'net_meter'
          ? ''
          : `, ${visit.time ?? t(`slots.${visit.slot}`)}`}
      </span>
      <StatusPill
        size="sm"
        tone={TONE[visit.status]}
        label={t(`status.${visit.notNeeded ? 'notNeeded' : visit.status}`)}
      />
      {crew && <span className="type-body-sm text-ink-faint">{crew}</span>}
      {note && <span className="type-body-sm text-ink-muted">{note}</span>}
    </div>
  );
}
