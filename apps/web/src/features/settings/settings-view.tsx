'use client';

import { EmptyState, PageHeader, pageEnter } from '@oneohm/design-system/web';
import type { Capability } from '@oneohm/domain';
import { Lock } from 'lucide-react';
import { motion } from 'motion/react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { type ComponentType, useEffect, useSyncExternalStore } from 'react';
import { ListSkeleton } from '@/components/query-state';
import { SHOW_MARKETING } from '@/features/marketing/visibility';
import { leaveSafely } from '@/lib/forms/leave-page';
import { useCurrentUser } from '@/providers/current-user';
import { ActivityPanel } from './activity/activity-panel';
import { AmcPlansPanel } from './after-sales/amc-plans-panel';
import { ServiceCategoriesPanel } from './after-sales/service-categories-panel';
import { WarrantyPanel } from './after-sales/warranty-panel';
import { AutomationPanel } from './automation/automation-panel';
import { CompanyPanel } from './company/company-panel';
import { CustomerGroupsPanel } from './customer-groups/customer-groups-panel';
import { DiscomsPanel } from './discoms/discoms-panel';
import { LeadStepsPanel } from './lead-steps/lead-steps-panel';
import { OnboardingPanel } from './onboarding/onboarding-panel';
import { PaymentPlansPanel } from './payment-plans/payment-plans-panel';
import { ProductsPanel } from './products/products-panel';
import { RatesPanel } from './rates/rates-panel';
import { RequirementsPanel } from './requirements/requirements-panel';
import { RewardsPanel } from './rewards/rewards-panel';
import { RolesPanel } from './roles/roles-panel';
import { ApprovalsPanel } from './rules/approvals-panel';
import { AssignmentPanel } from './rules/assignment-panel';
import { DashboardPanel } from './rules/dashboard-panel';
import { LeadAssignmentSection } from './rules/lead-assignment-section';
import { ProjectTypesPanel } from './rules/project-types-panel';
import { RemindersPanel } from './rules/reminders-panel';
import { MOVED_TO_MARKETING, openSection, type Section, visibleMenu } from './settings-menu';
import { SettingsNav } from './settings-nav';
import { MessageTemplatesPanel } from './templates/message-templates-panel';
import { TaskTemplatesPanel } from './templates/task-templates-panel';
import { VisitsPanel } from './visits/visits-panel';
import { WorkforcePanel } from './workforce/workforce-panel';
import { WorkingTimePanel } from './working-time/working-time-panel';

const TABS = [
  { value: 'roles', requires: 'roles.manage', Panel: RolesPanel },
  { value: 'company', requires: 'settings.manage', Panel: CompanyPanel },
  { value: 'products', requires: 'settings.manage', Panel: ProductsPanel },
  { value: 'rates', requires: 'settings.manage', Panel: RatesPanel },
  { value: 'payments', requires: 'settings.manage', Panel: PaymentPlansPanel },
  { value: 'discoms', requires: 'settings.manage', Panel: DiscomsPanel },
  { value: 'whatsappOnboarding', requires: 'settings.manage', Panel: OnboardingPanel },
  { value: 'leadSteps', requires: 'settings.manage', Panel: LeadStepsPanel },
  { value: 'leadAssignment', requires: 'settings.manage', Panel: LeadAssignmentSection },
  { value: 'customerGroups', requires: 'settings.manage', Panel: CustomerGroupsPanel },
  { value: 'workforce', requires: 'settings.manage', Panel: WorkforcePanel },
  { value: 'workingTime', requires: 'settings.manage', Panel: WorkingTimePanel },
  { value: 'visits', requires: 'settings.manage', Panel: VisitsPanel },
  { value: 'rewards', requires: 'settings.manage', Panel: RewardsPanel },
  { value: 'tasks', requires: 'settings.manage', Panel: TaskTemplatesPanel },
  { value: 'documents', requires: 'settings.manage', Panel: RequirementsPanel },
  { value: 'messages', requires: 'settings.manage', Panel: MessageTemplatesPanel },
  { value: 'serviceSla', requires: 'settings.manage', Panel: ServiceCategoriesPanel },
  { value: 'warranty', requires: 'settings.manage', Panel: WarrantyPanel },
  { value: 'amcPlans', requires: 'settings.manage', Panel: AmcPlansPanel },
  { value: 'projectTypes', requires: 'settings.manage', Panel: ProjectTypesPanel },
  { value: 'approvals', requires: 'settings.manage', Panel: ApprovalsPanel },
  { value: 'assignment', requires: 'settings.manage', Panel: AssignmentPanel },
  { value: 'reminders', requires: 'settings.manage', Panel: RemindersPanel },
  { value: 'dashboard', requires: 'settings.manage', Panel: DashboardPanel },
  { value: 'automation', requires: 'settings.manage', Panel: AutomationPanel },
  { value: 'activity', requires: 'audit.view', Panel: ActivityPanel },
] as const satisfies readonly {
  value: Section;
  requires: Capability;
  Panel: ComponentType;
}[];

const subscribeNothing = () => () => undefined;

/**
 * False on the server and while hydrating, true after. The panels share queries with the
 * shell (the company name), which can load before this Suspense boundary hydrates; the
 * panel then rendered its form where the server sent a skeleton, a hydration error.
 */
function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );
}

/** Every setting, grouped down the side (see settings-menu); the open section lives in `?tab=`. */
export function SettingsView() {
  const t = useTranslations('settings');
  const user = useCurrentUser();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const hydrated = useHydrated();
  const allowed = TABS.filter((tab) => user.capabilities.includes(tab.requires));
  const groups = visibleMenu(allowed.map((tab) => tab.value));
  const opened = openSection(groups, params.get('tab'));
  const current = allowed.find((tab) => tab.value === opened);

  const select = (value: Section) => {
    const next = new URLSearchParams(params);
    next.set('tab', value);
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };
  // The address always names the open section: plain /settings, or an unknown or
  // forbidden `?tab=`, is rewritten to what is shown, so a copied link opens the same.
  const asked = params.get('tab');
  const moved = SHOW_MARKETING && asked !== null && MOVED_TO_MARKETING.includes(asked);
  // Campaigns and referrals now live in Marketing: an old link goes there.
  useEffect(() => {
    if (moved) router.replace('/marketing');
  }, [moved, router]);
  useEffect(() => {
    if (moved || !current || asked === current.value) return;
    const next = new URLSearchParams(params);
    next.set('tab', current.value);
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  }, [asked, current, moved, params, pathname, router]);

  return (
    <motion.div {...pageEnter} className="mx-auto flex w-full max-w-[90rem] flex-col gap-8 py-2">
      <PageHeader title={t('title')} description={t('description')} />
      {current ? (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[14rem_minmax(0,1fr)]">
          <SettingsNav
            groups={groups}
            current={current.value}
            onSelect={(value) => leaveSafely(() => select(value))}
            labelOf={(value) => t(`tabs.${value}`)}
          />
          <div className="min-w-0">
            {hydrated ? <current.Panel /> : <ListSkeleton label={t('loading')} rows={4} />}
          </div>
        </div>
      ) : (
        <EmptyState icon={<Lock />} title={t('noAccess')} />
      )}
    </motion.div>
  );
}
