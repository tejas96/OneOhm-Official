import type { Capability } from '@oneohm/domain';
import {
  Award,
  BookOpen,
  Boxes,
  CalendarClock,
  ChartColumn,
  CircleGauge,
  FileText,
  HardHat,
  IndianRupee,
  type LucideIcon,
  MapPinned,
  Megaphone,
  Settings2,
  SolarPanel,
  Sun,
  Target,
  Users,
  UsersRound,
  UtilityPole,
  Wrench,
} from 'lucide-react';

export interface NavItem {
  /** Message key under `nav.items` and the route segment. */
  readonly key: string;
  readonly href: string;
  readonly icon: LucideIcon;
  /** Screens not built yet stay in the list (the product's shape) but do not link anywhere. */
  readonly built: boolean;
  /** Shown only to people holding at least one of these. */
  readonly requires?: readonly Capability[];
  /** Also shown to anyone someone reports to (the live map). */
  readonly orHasReports?: boolean;
  /** For OneOhm's own people only: partners and resellers do not see it. */
  readonly staffOnly?: boolean;
}

export interface NavGroup {
  /** Message key under `nav.groups`; `null` for the ungrouped top entries. */
  readonly key: string | null;
  readonly items: readonly NavItem[];
}

/** One list for the whole web app, in the order an EPC business works. */
export const NAVIGATION: readonly NavGroup[] = [
  {
    key: null,
    items: [
      { key: 'today', href: '/today', icon: Sun, built: true },
      {
        key: 'rewards',
        href: '/rewards',
        icon: Award,
        built: true,
        // Staff only, like the API: partners and resellers have no attendance or rewards.
        requires: ['attendance.mark', 'leave.request'],
      },
      {
        key: 'visits',
        href: '/visits',
        icon: CalendarClock,
        built: true,
        requires: [
          'leads.view_all',
          'leads.manage',
          'projects.view_all',
          'service.manage',
          'surveys.perform',
        ],
      },
      {
        key: 'live',
        href: '/live',
        icon: MapPinned,
        built: true,
        requires: ['people.manage'],
        orHasReports: true,
      },
      {
        key: 'commandCenter',
        href: '/command-center',
        icon: CircleGauge,
        built: true,
        requires: ['dashboard.view_business'],
      },
    ],
  },
  {
    key: 'sales',
    items: [
      {
        key: 'marketing',
        href: '/marketing',
        icon: Megaphone,
        built: true,
        requires: ['marketing.manage'],
      },
      {
        key: 'leads',
        href: '/leads',
        icon: Target,
        built: true,
        requires: ['leads.view_all', 'leads.view_own', 'leads.manage'],
      },
      {
        key: 'quotations',
        href: '/quotations',
        icon: FileText,
        built: true,
        requires: ['quotations.view', 'quotations.create'],
      },
      {
        key: 'customers',
        href: '/customers',
        icon: Users,
        built: true,
        requires: ['customers.view'],
      },
    ],
  },
  {
    key: 'delivery',
    items: [
      {
        key: 'projects',
        href: '/projects',
        icon: SolarPanel,
        built: true,
        requires: ['projects.view_all'],
      },
      {
        key: 'discom',
        href: '/discom',
        icon: UtilityPole,
        built: true,
        requires: ['discom.manage'],
      },
      {
        key: 'contractors',
        href: '/contractors',
        icon: HardHat,
        built: true,
        requires: ['contractors.manage'],
      },
      {
        key: 'service',
        href: '/service',
        icon: Wrench,
        built: true,
        requires: ['service.manage', 'customers.view'],
      },
    ],
  },
  {
    key: 'business',
    items: [
      {
        key: 'finance',
        href: '/finance',
        icon: IndianRupee,
        built: true,
        requires: ['finance.view'],
      },
      {
        key: 'inventory',
        href: '/inventory',
        icon: Boxes,
        built: true,
        requires: ['inventory.view'],
      },
      {
        key: 'team',
        href: '/team',
        icon: UsersRound,
        built: true,
        requires: ['people.view', 'people.manage'],
      },
      {
        key: 'reports',
        href: '/reports',
        icon: ChartColumn,
        built: true,
        requires: ['dashboard.view_business'],
      },
    ],
  },
  {
    key: null,
    items: [
      {
        key: 'knowledge',
        href: '/knowledge',
        icon: BookOpen,
        built: true,
        staffOnly: true,
      },
      {
        key: 'settings',
        href: '/settings',
        icon: Settings2,
        built: true,
        requires: ['settings.manage', 'roles.manage', 'audit.view'],
      },
    ],
  },
];
