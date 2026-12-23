'use client';

import type { ProjectDetail } from '@oneohm/api-contracts';
import { Card, CardHeader } from '@oneohm/design-system/web';
import { CHECKLIST_TICKED, checklistFactLabel, factLabel } from '@oneohm/domain';
import { dayText, formatInr } from '@oneohm/shared';
import { useTranslations } from 'next-intl';
import { formatPhone } from '@/lib/format/contact';

/** Shown masked: the full number is only for the report that prints it. */
const MASKED = new Set(['consumer_aadhaar_number']);

function shown(key: string, value: string, yes: string): string {
  if (MASKED.has(key) && value.length > 4) return `•••• ${value.slice(-4)}`;
  if (key === 'consumer_phone') return formatPhone(value);
  // Stored in paise, like every amount.
  if (key === 'system_cost' && /^\d+$/.test(value)) return formatInr(Number(value));
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return dayText(value);
  return value === CHECKLIST_TICKED ? yes : value;
}

/**
 * Every fact the project holds, read-only (migration Step 16): facts recorded by tasks,
 * filled for reports, or kept from the old app. Tasks show only their own.
 */
export function RecordedDetails({
  facts,
  tasks,
}: {
  readonly facts: Readonly<Record<string, string>>;
  /** Their checklists hold the words of ticks written in Settings. */
  readonly tasks: ProjectDetail['tasks'];
}) {
  const t = useTranslations('projects.reports.recorded');
  const ticked = new Map(
    tasks.flatMap((task) => task.checklist.map((item) => [item.key, item.label] as const)),
  );
  const rows = Object.entries(facts)
    .filter(([, value]) => value.trim() !== '')
    .map(([key, value]) => ({
      key,
      label: ticked.get(key) ?? checklistFactLabel(key) ?? factLabel(key),
      value: shown(key, value, t('yes')),
    }))
    .sort((a, b) => a.label.localeCompare(b.label));
  return (
    <Card id="recorded-details" className="flex scroll-mt-24 flex-col overflow-hidden">
      <CardHeader title={t('title')} description={t('description')} />
      {rows.length === 0 ? (
        <p className="border-t border-hairline px-5 py-4 type-body-sm text-ink-faint">
          {t('empty')}
        </p>
      ) : (
        <dl className="grid grid-cols-1 gap-px border-t border-hairline bg-hairline sm:grid-cols-2">
          {rows.map((row) => (
            <div
              key={row.key}
              className="flex min-w-0 flex-col gap-0.5 bg-raised px-5 py-3 sm:odd:last:col-span-2"
            >
              <dt className="type-body-sm text-ink-faint">{row.label}</dt>
              <dd className="whitespace-pre-line type-body-sm text-ink [overflow-wrap:anywhere]">
                {row.value}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </Card>
  );
}
