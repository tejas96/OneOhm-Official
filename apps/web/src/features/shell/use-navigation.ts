'use client';

import { usePathname } from 'next/navigation';
import { useMemo } from 'react';
import { SHOW_KNOWLEDGE } from '@/features/knowledge/visibility';
import { SHOW_LIVE_MAP_IN_NAVIGATION } from '@/features/live-map/visibility';
import { SHOW_MARKETING } from '@/features/marketing/visibility';
import { useCurrentUser } from '@/providers/current-user';
import { NAVIGATION, type NavGroup, type NavItem } from './navigation';

/** The menu this person may see: items they hold a capability for, empty groups dropped. */
export function useAllowedNavigation(): readonly NavGroup[] {
  const user = useCurrentUser();
  return useMemo(() => {
    const allowed = (item: NavItem) =>
      (item.key !== 'live' || SHOW_LIVE_MAP_IN_NAVIGATION) &&
      (item.key !== 'marketing' || SHOW_MARKETING) &&
      (item.key !== 'knowledge' || SHOW_KNOWLEDGE) &&
      (!item.staffOnly || user.kind === 'staff') &&
      (!item.requires ||
        item.requires.some((capability) => user.capabilities.includes(capability)) ||
        (item.orHasReports === true && user.hasReports === true));
    return NAVIGATION.map((group) => ({ ...group, items: group.items.filter(allowed) })).filter(
      (group) => group.items.length > 0,
    );
  }, [user.capabilities, user.hasReports, user.kind]);
}

/** Whether a menu entry owns the current page (its own path or anything under it). */
export function useIsCurrent(href: string): boolean {
  const pathname = usePathname();
  return pathname === href || pathname.startsWith(`${href}/`);
}
