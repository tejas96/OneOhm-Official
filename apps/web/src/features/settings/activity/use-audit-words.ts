'use client';

import { isCapability } from '@oneohm/domain';
import { useTranslations } from 'next-intl';
import type { Words } from './audit-value';

/** The names Settings gives to rights, for the rights a role change added or took away. */
export function useAuditWords(): Words {
  const t = useTranslations('settings.capabilities');
  return (value) => (isCapability(value) ? t(value) : undefined);
}
