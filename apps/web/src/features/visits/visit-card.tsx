'use client';

import type { Visit, VisitScope, VisitsOf } from '@oneohm/api-contracts';
import { Button, cn, Field, Input, Select } from '@oneohm/design-system/web';
import type { Capability } from '@oneohm/domain';
import { todayIn } from '@oneohm/shared';
import { CalendarCheck, Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useSendAction } from '@/features/send-to-customer/use-send-to-customer';
import { useFormatter } from '@/lib/format/use-formatter';
import { useCan } from '@/providers/current-user';
import { CancelVisitButton } from './cancel-visit-button';
import { useVisitMutations, useVisits } from './use-visits';
import { showsTaskDifference, visitActions } from './visit-actions';
import { VisitLine } from './visit-line';

const rightsOf = (scope: VisitScope): Capability[] =>
  scope.taskId
    ? ['projects.manage', 'tasks.assign']
    : scope.serviceRequestId
      ? ['service.manage']
      : ['leads.manage'];

const DAY = { weekday: 'short', day: 'numeric', month: 'short' } as const;
const OPEN = new Set(['proposed', 'confirmed']);

/**
 * The visit to the customer's home for a task, a lead's survey or a service request (redesign
 * §8): what the customer picked, confirm / change / cancel / done, and the day to set. A DISCOM
 * inspection or net-meter date is set here and told to the customer ("Tell DISCOM date").
 */
export function VisitCard({
  scope,
  compact = false,
}: {
  readonly scope: VisitScope;
  /**
   * The screen already has its own day picker and heading (a service ticket): only the
   * status and steps, shown inside that section.
   */
  readonly compact?: boolean;
}) {
  // The same rights the server asks for this kind of visit.
  const allowed = useCan(...rightsOf(scope));
  const query = useVisits(scope, allowed);
  if (!allowed || !query.data?.kind) return null;
  return <VisitBody scope={scope} data={query.data} compact={compact} />;
}

function VisitBody({
  scope,
  data,
  compact,
}: {
  readonly scope: VisitScope;
  readonly data: VisitsOf;
  readonly compact: boolean;
}) {
  const t = useTranslations('visits');
  const format = useFormatter();
  const visit = data.visits.find((one) => OPEN.has(one.status)) ?? data.visits[0];
  const can = visitActions(visit);
  const open = visit && can.open ? visit : undefined;
  // No message goes when the step never messages, or the "Visit booked" message is off.
  const quietBooking = !data.customerMessages || Boolean(data.bookedMessageOff);
  const mutations = useVisitMutations(scope);
  const ask = useSendAction(scope);
  const [day, setDay] = useState(open?.day ?? data.freeDays[0] ?? '');
  const [start, setStart] = useState(open?.startMin != null ? String(open.startMin) : '');
  // The free times of the day picked (the open visit's own time stays offered for re-confirming).
  const times = [
    ...(open && open.day === day && open.startMin != null && open.time
      ? [{ value: String(open.startMin), label: open.time }]
      : []),
    ...(data.freeTimes[day] ?? [])
      .filter((one) => one.startMin !== open?.startMin || open?.day !== day)
      .map((one) => ({ value: String(one.startMin), label: one.label })),
  ];
  const chosen = times.some((one) => one.value === start) ? start : (times[0]?.value ?? '');
  const label = (iso: string) =>
    format.dateTime(new Date(`${iso}T00:00:00Z`), { ...DAY, timeZone: 'UTC' });
  const days = data.freeDays.map((value) => ({ value, label: label(value) }));
  return (
    // Compact sits inside the ticket's own visit section, under its heading (QA F4).
    <section className={cn('flex flex-col gap-3', frameOf(scope, compact))}>
      {!compact && <VisitTitle kind={data.kind ?? 'service'} onLead={Boolean(scope.leadId)} />}
      {visit && <VisitLine visit={visit} label={label(visit.day)} />}
      {open && data.taskStartDate && showsTaskDifference(open, data.taskStartDate) && (
        <p className="type-body-sm text-at-risk">
          {t('taskDiffers', { task: label(data.taskStartDate), visit: label(open.day) })}
        </p>
      )}
      {open?.status === 'proposed' && (
        <p className="type-body-sm text-ink-muted">{t('proposedHint')}</p>
      )}
      {!compact && <MessageHint data={data} />}
      {!compact && (
        <div className="flex flex-wrap items-end gap-3">
          <Field label={t('day')} className="sm:max-w-44">
            {data.presence ? (
              <Input
                type="date"
                min={todayIn()}
                value={day}
                onChange={(e) => setDay(e.target.value)}
              />
            ) : (
              <Select
                value={day || undefined}
                onValueChange={setDay}
                options={withCurrent(days, day, label)}
                placeholder={t('noFreeDay')}
              />
            )}
          </Field>
          {!data.presence && (
            <Field label={t('time')} className="sm:max-w-48">
              <Select
                value={chosen || undefined}
                onValueChange={setStart}
                options={times}
                placeholder={t('noFreeTime')}
              />
            </Field>
          )}
          <Button
            variant="secondary"
            leadingIcon={<CalendarCheck />}
            disabled={!day || (!data.presence && !chosen)}
            pending={mutations.set.isPending}
            onClick={() =>
              mutations.set.mutate(
                data.presence
                  ? { day, slot: 'morning' }
                  : {
                      day,
                      slot: Number(chosen) < 720 ? 'morning' : 'afternoon',
                      startMin: Number(chosen),
                    },
              )
            }
          >
            {t(setLabel(data.presence, visit?.status, quietBooking))}
          </Button>
        </div>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        {!data.presence && data.customerMessages && (
          <Button
            variant="quiet"
            pending={ask.isPending}
            onClick={() => ask.mutate({ action: 'ask_visit', ...scope })}
          >
            {t('ask')}
          </Button>
        )}
        {open?.status === 'proposed' && (
          <Button
            variant="secondary"
            leadingIcon={<Check />}
            pending={mutations.set.isPending}
            onClick={() =>
              mutations.set.mutate({
                day: open.day,
                slot: open.slot,
                ...(open.startMin != null ? { startMin: open.startMin } : {}),
              })
            }
          >
            {t('confirm')}
          </Button>
        )}
        {can.done && visit && (
          <Button
            variant="quiet"
            pending={mutations.done.isPending}
            onClick={() => mutations.done.mutate(visit.id)}
          >
            {t('done')}
          </Button>
        )}
        {open && (
          <CancelVisitButton
            told={data.customerMessages && Boolean(data.chatOpen)}
            pending={mutations.cancel.isPending}
            onCancel={() => mutations.cancel.mutate(open.id)}
          />
        )}
      </div>
    </section>
  );
}

/** On a lead the visit is a card of its own, next to "Log what happened"; on a task it is a part. */
const frameOf = (scope: VisitScope, compact: boolean) => {
  if (scope.leadId) return 'rounded-[28px] border border-hairline bg-raised p-5 shadow-e1';
  return compact ? undefined : 'border-t border-hairline pt-5';
};

/** The card's title; on a lead also what a booking changes there: its stage and next follow-up. */
function VisitTitle({ kind, onLead }: { readonly kind: Visit['kind']; readonly onLead: boolean }) {
  const t = useTranslations('visits');
  if (!onLead)
    return <h3 className="type-overline text-ink-faint uppercase">{t(`title.${kind}`)}</h3>;
  return (
    <div className="flex flex-col gap-1">
      <h2 className="type-title-md text-ink">{t(`title.${kind}`)}</h2>
      <p className="type-body-sm text-ink-muted">{t('leadHint')}</p>
    </div>
  );
}

/** Why the customer is not told: the step never messages, or the message is switched off. */
function MessageHint({ data }: { readonly data: VisitsOf }) {
  const t = useTranslations('visits');
  if (!data.customerMessages)
    return <p className="type-body-sm text-ink-muted">{t('noMessages')}</p>;
  if (data.bookedMessageOff)
    return <p className="type-body-sm text-at-risk">{t('bookedMessageOff')}</p>;
  return null;
}

/** "… and tell the customer" only when a message really goes. */
const setLabel = (presence: boolean, status: Visit['status'] | undefined, quiet: boolean) => {
  if (presence) return 'tellDate';
  if (status === 'missed') return quiet ? 'bookAgainQuiet' : 'bookAgain';
  if (status === 'proposed' || status === 'confirmed') return quiet ? 'moveQuiet' : 'move';
  return quiet ? 'bookQuiet' : 'book';
};

/** The free days plus the visit's own day, which may no longer be free. */
function withCurrent(
  days: readonly { value: string; label: string }[],
  current: string,
  label: (iso: string) => string,
) {
  return !current || days.some((one) => one.value === current)
    ? [...days]
    : [{ value: current, label: label(current) }, ...days];
}
