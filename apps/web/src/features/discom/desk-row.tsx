'use client';

import type { DiscomDeskItem } from '@oneohm/api-contracts';
import { Badge, Button, cn, listItemEnter } from '@oneohm/design-system/web';
import { officeLabel } from '@oneohm/domain';
import { Building2, CalendarClock, FileDigit, Phone, PhoneCall } from 'lucide-react';
import { motion } from 'motion/react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { formatPhone } from '@/lib/format/contact';
import { useFormatter } from '@/lib/format/use-formatter';

/** The site's office and its division in-charge, with a call link (desk staff only). */
function SiteOffice({ office }: { readonly office: NonNullable<DiscomDeskItem['siteOffice']> }) {
  const t = useTranslations('discom.desk');
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className="inline-flex items-center gap-1">
        <Building2 aria-hidden className="size-3.5" />
        {office.active ? officeLabel(office) : t('officeArchived', { office: officeLabel(office) })}
      </span>
      {office.inchargeName && <span>{t('incharge', { name: office.inchargeName })}</span>}
      {office.inchargePhone && (
        <a
          href={`tel:${office.inchargePhone}`}
          className="inline-flex items-center gap-1 text-accent tabular-nums hover:underline"
          aria-label={t('callIncharge', { phone: formatPhone(office.inchargePhone) })}
        >
          <Phone aria-hidden className="size-3.5" />
          {formatPhone(office.inchargePhone)}
        </a>
      )}
    </span>
  );
}

export function DeskRow({
  item,
  index,
  onFollowUp,
}: {
  readonly item: DiscomDeskItem;
  readonly index: number;
  readonly onFollowUp: () => void;
}) {
  const t = useTranslations('discom.desk');
  const format = useFormatter();
  const late = item.ageDays > item.expectedDays;
  const share = Math.min(1, item.ageDays / Math.max(1, item.expectedDays));
  return (
    <motion.li
      {...listItemEnter(index)}
      className="grid grid-cols-1 gap-3 py-4 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_auto] md:items-center"
    >
      <div className="flex min-w-0 flex-col gap-1">
        <p className="flex flex-wrap items-center gap-2 font-mono text-[0.75rem] text-ink-faint">
          {item.subject}
          {item.kind === 'change_request' && <Badge variant="accent">{t('changeRequest')}</Badge>}
        </p>
        <Link href={item.href} className="type-title-md text-ink hover:text-accent">
          {item.title}
        </Link>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 type-body-sm text-ink-muted">
          {item.referenceNumber && (
            <span className="inline-flex items-center gap-1 font-mono text-[0.8125rem]">
              <FileDigit aria-hidden className="size-3.5" />
              {item.referenceNumber}
            </span>
          )}
          {item.siteOffice && <SiteOffice office={item.siteOffice} />}
          {item.office && <span>{item.office}</span>}
          {item.assignee && <span>{item.assignee.fullName}</span>}
          {item.note && <span className="truncate text-ink-faint">{item.note}</span>}
        </p>
      </div>
      <div className="flex flex-col gap-1.5">
        <span className={cn('type-body-sm tabular-nums', late ? 'text-overdue' : 'text-ink')}>
          {t('age', { days: item.ageDays, expected: item.expectedDays })}
        </span>
        <span className="h-1.5 overflow-hidden rounded-full bg-sunken" aria-hidden>
          <span
            className={cn('block h-full rounded-full', late ? 'bg-overdue' : 'bg-waiting-solid')}
            style={{ width: `${share * 100}%` }}
          />
        </span>
      </div>
      <div className="flex items-center gap-2 md:justify-end">
        {item.nextFollowUpOn && (
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded-full px-2.5 py-1 type-label',
              item.followUpDue ? 'bg-at-risk-tint text-at-risk' : 'bg-sunken text-ink-muted',
            )}
          >
            <CalendarClock aria-hidden className="size-3.5" />
            {format.dateTime(new Date(item.nextFollowUpOn), { day: 'numeric', month: 'short' })}
          </span>
        )}
        {item.kind === 'task' ? (
          <Button size="sm" variant="secondary" leadingIcon={<PhoneCall />} onClick={onFollowUp}>
            {t('followUp')}
          </Button>
        ) : (
          <Button asChild size="sm" variant="secondary">
            <Link href={item.href}>{t('open')}</Link>
          </Button>
        )}
      </div>
    </motion.li>
  );
}
