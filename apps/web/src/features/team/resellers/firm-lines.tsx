'use client';

import type { ResellerFirm } from '@oneohm/api-contracts';
import { cn } from '@oneohm/design-system/web';
import { Building2 } from 'lucide-react';
import { useTranslations } from 'next-intl';

/** A reseller's firm: company (and code), contact person and GSTIN, as far as they are saved. */
export function FirmLines({
  firm,
  className,
}: {
  readonly firm: ResellerFirm | null | undefined;
  readonly className?: string;
}) {
  const t = useTranslations('team.profile.firm');
  if (!firm) return null;
  const details = [
    firm.contactPerson ? t('contactLine', { name: firm.contactPerson }) : null,
    firm.gstin ? t('gstinLine', { gstin: firm.gstin }) : null,
  ].filter((line): line is string => line !== null);
  if (!firm.name && !firm.code && details.length === 0) return null;
  return (
    <span className={cn('flex flex-col type-body-sm', className)}>
      {(firm.name || firm.code) && (
        <span className="flex items-center gap-1.5 text-ink-muted">
          <Building2 aria-hidden className="size-3.5 shrink-0 text-ink-faint" />
          <span>
            {firm.name}
            {firm.code && (
              <span className="ml-1.5 font-mono text-[0.75rem] text-ink-faint">
                {t('codeLine', { code: firm.code })}
              </span>
            )}
          </span>
        </span>
      )}
      {details.map((line) => (
        <span key={line} className="text-[0.75rem] text-ink-faint">
          {line}
        </span>
      ))}
    </span>
  );
}
