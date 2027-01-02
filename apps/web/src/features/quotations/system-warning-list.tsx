'use client';

import { CircleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { catalogName } from '@/components/product-search';
import type { SystemWarning } from './system-warnings';

/** A warning in words, the same under its field and in the pop-up before saving. */
export function useWarningText(): (warning: SystemWarning) => string {
  const t = useTranslations('quotations.warnings');
  const phaseT = useTranslations('quotations.inverters.phaseName');
  return (warning) => {
    switch (warning.kind) {
      case 'overLoad':
        return t('overLoad', { size: warning.capacityWp / 1000, load: warning.loadW / 1000 });
      case 'phaseMismatch':
        return t('phaseMismatch', {
          name: catalogName(warning.product),
          inverter: phaseT(warning.inverter),
          site: phaseT(warning.site),
        });
      case 'batteryTwice':
        return t('batteryTwice', { name: catalogName(warning.product) });
      default:
        return t(warning.kind);
    }
  };
}

/** Warnings under the field they are about. */
export function SystemWarningList({ warnings }: { readonly warnings: readonly SystemWarning[] }) {
  const text = useWarningText();
  return warnings.map((warning) => (
    <p
      key={text(warning)}
      className="flex items-start gap-1.5 rounded-md bg-at-risk-tint px-3 py-2 type-body-sm text-at-risk"
    >
      <CircleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
      {text(warning)}
    </p>
  ));
}
