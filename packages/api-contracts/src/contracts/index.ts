import { afterSalesContract, customerAfterSalesContract } from './after-sales.contract';
import { auditContract } from './audit.contract';
import { authContract } from './auth.contract';
import { bankPayoutsContract } from './bank-payouts.contract';
import { bankingContract } from './banking.contract';
import { billingContract, customerBillingContract } from './billing.contract';
import { businessReportsContract } from './business-reports.contract';
import { businessSettingsContract } from './business-settings.contract';
import { cashHandlingContract } from './cash-handling.contract';
import { catalogContract } from './catalog.contract';
import { commissionsContract } from './commissions.contract';
import { contractorsContract } from './contractors.contract';
import { crmContract } from './crm.contract';
import { customerContract } from './customer.contract';
import { customerAadhaarContract } from './customer-aadhaar.contract';
import { customerContactContract } from './customer-contact.contract';
import { customerFamilyContract } from './customer-family.contract';
import { customerGroupsContract } from './customer-groups.contract';
import {
  customerAppLanguageContract,
  customerLanguageContract,
} from './customer-language.contract';
import { customerPayContract } from './customer-pay.contract';
import { discomContract } from './discom.contract';
import { discomOfficesContract } from './discom-offices.contract';
import { changeRequestTypesContract, reportFormatsContract } from './discom-setup.contract';
import { documentBundleContract } from './document-bundle.contract';
import { documentChecklistContract } from './document-checklist.contract';
import { customerActionContracts } from './document-requests.contract';
import { documentRequirementsContract } from './document-requirements.contract';
import { documentsContract } from './documents.contract';
import { dutyPointsContract } from './duty-points.contract';
import { engagementContract } from './engagement.contract';
import { financeContract } from './finance.contract';
import { gatewayCheckContract } from './gateway-check.contract';
import { inventoryContract } from './inventory.contract';
import { leadCampaignsContract } from './lead-campaigns.contract';
import { leadIntakeContract } from './lead-intake.contract';
import { leadStepsContract } from './lead-steps.contract';
import { listsContract } from './lists.contract';
import { liveMapContract } from './live-map.contract';
import { mapsContract } from './maps.contract';
import { marketingContract } from './marketing.contract';
import { monthSheetContract } from './month-sheet.contract';
import { notificationsContract } from './notifications.contract';
import { paymentLinksContract } from './payment-links.contract';
import { paymentPlansContract } from './payment-plans.contract';
import { peopleContract } from './people.contract';
import { productDatasheetContract } from './product-datasheet.contract';
import { projectChangesContract } from './project-changes.contract';
import { projectTeamContract } from './project-team.contract';
import { projectsContract, tasksContract } from './projects.contract';
import { purchasingContract } from './purchasing.contract';
import { quotationsContract } from './quotations.contract';
import { customerReferralsContract, referralsContract } from './referrals.contract';
import { reportsContract } from './reports.contract';
import { rewardsContract } from './rewards.contract';
import { searchContract } from './search.contract';
import { serviceDeskContract } from './service-desk.contract';
import { serviceVisitsContract } from './service-visits.contract';
import { siteActivityContract } from './site-activity.contract';
import { siteConnectionContract } from './site-connection.contract';
import { skillsContract } from './skills.contract';
import { customerStageRatingsContract, stageRatingsContract } from './stage-ratings.contract';
import { stateSupportContract } from './state-support.contract';
import { structurePhotosContract } from './structure-photos.contract';
import { teamLoadContract } from './team-load.contract';
import { templatesContract } from './templates.contract';
import { trackContract } from './track.contract';
import { whatsappContract } from './whatsapp.contract';
import { workforceContract } from './workforce.contract';

/**
 * The whole public API as module contracts. Each app assembles the router with
 * `initContract().router(apiRouterDefinition, apiContractOptions)`.
 */
export type ApiRouterDefinition = typeof customerActionContracts & {
  readonly auth: typeof authContract;
  readonly people: typeof peopleContract;
  readonly catalog: typeof catalogContract;
  readonly crm: typeof crmContract;
  readonly customer: typeof customerContract;
  readonly quotations: typeof quotationsContract;
  readonly projects: typeof projectsContract;
  readonly tasks: typeof tasksContract;
  readonly reports: typeof reportsContract;
  readonly documents: typeof documentsContract;
  readonly serviceDesk: typeof serviceDeskContract;
  readonly inventory: typeof inventoryContract;
  readonly finance: typeof financeContract;
  readonly billing: typeof billingContract;
  readonly customerBilling: typeof customerBillingContract;
  readonly customerPay: typeof customerPayContract;
  readonly contractors: typeof contractorsContract;
  readonly discom: typeof discomContract;
  readonly changeRequestTypes: typeof changeRequestTypesContract;
  readonly reportFormats: typeof reportFormatsContract;
  readonly discomOffices: typeof discomOfficesContract;
  readonly workforce: typeof workforceContract;
  readonly rewards: typeof rewardsContract;
  readonly notifications: typeof notificationsContract;
  readonly paymentLinks: typeof paymentLinksContract;
  readonly whatsapp: typeof whatsappContract;
  readonly templates: typeof templatesContract;
  readonly audit: typeof auditContract;
  readonly paymentPlans: typeof paymentPlansContract;
  readonly afterSales: typeof afterSalesContract;
  readonly customerAfterSales: typeof customerAfterSalesContract;
  readonly referrals: typeof referralsContract;
  readonly customerReferrals: typeof customerReferralsContract;
  readonly commissions: typeof commissionsContract;
  readonly documentChecklist: typeof documentChecklistContract;
  readonly documentBundle: typeof documentBundleContract;
  readonly teamLoad: typeof teamLoadContract;
  readonly businessReports: typeof businessReportsContract;
  readonly siteActivity: typeof siteActivityContract;
  readonly siteConnection: typeof siteConnectionContract;
  readonly purchasing: typeof purchasingContract;
  readonly cashHandling: typeof cashHandlingContract;
  readonly skills: typeof skillsContract;
  readonly leadCampaigns: typeof leadCampaignsContract;
  readonly leadSteps: typeof leadStepsContract;
  readonly documentRequirements: typeof documentRequirementsContract;
  readonly customerFamily: typeof customerFamilyContract;
  readonly customerAppLanguage: typeof customerAppLanguageContract;
  readonly customerLanguage: typeof customerLanguageContract;
  readonly customerContact: typeof customerContactContract;
  readonly customerGroups: typeof customerGroupsContract;
  readonly customerAadhaar: typeof customerAadhaarContract;
  readonly bankPayouts: typeof bankPayoutsContract;
  readonly banking: typeof bankingContract;
  readonly gatewayCheck: typeof gatewayCheckContract;
  readonly stageRatings: typeof stageRatingsContract;
  readonly customerStageRatings: typeof customerStageRatingsContract;
  readonly serviceVisits: typeof serviceVisitsContract;
  readonly leadIntake: typeof leadIntakeContract;
  readonly engagement: typeof engagementContract;
  readonly dutyPoints: typeof dutyPointsContract;
  readonly liveMap: typeof liveMapContract;
  readonly monthSheet: typeof monthSheetContract;
  readonly projectTeam: typeof projectTeamContract;
  readonly productDatasheet: typeof productDatasheetContract;
  readonly structurePhotos: typeof structurePhotosContract;
  readonly lists: typeof listsContract;
  readonly search: typeof searchContract;
  readonly maps: typeof mapsContract;
  readonly marketing: typeof marketingContract;
  readonly businessSettings: typeof businessSettingsContract;
  readonly projectChanges: typeof projectChangesContract;
  readonly stateSupport: typeof stateSupportContract;
  readonly track: typeof trackContract;
};

export const apiRouterDefinition: ApiRouterDefinition = {
  ...customerActionContracts,
  auth: authContract,
  people: peopleContract,
  catalog: catalogContract,
  crm: crmContract,
  customer: customerContract,
  quotations: quotationsContract,
  projects: projectsContract,
  tasks: tasksContract,
  reports: reportsContract,
  documents: documentsContract,
  serviceDesk: serviceDeskContract,
  inventory: inventoryContract,
  finance: financeContract,
  billing: billingContract,
  customerBilling: customerBillingContract,
  customerPay: customerPayContract,
  contractors: contractorsContract,
  discom: discomContract,
  changeRequestTypes: changeRequestTypesContract,
  reportFormats: reportFormatsContract,
  discomOffices: discomOfficesContract,
  workforce: workforceContract,
  rewards: rewardsContract,
  notifications: notificationsContract,
  paymentLinks: paymentLinksContract,
  whatsapp: whatsappContract,
  templates: templatesContract,
  audit: auditContract,
  paymentPlans: paymentPlansContract,
  afterSales: afterSalesContract,
  customerAfterSales: customerAfterSalesContract,
  referrals: referralsContract,
  customerReferrals: customerReferralsContract,
  commissions: commissionsContract,
  documentChecklist: documentChecklistContract,
  documentBundle: documentBundleContract,
  teamLoad: teamLoadContract,
  businessReports: businessReportsContract,
  siteActivity: siteActivityContract,
  siteConnection: siteConnectionContract,
  purchasing: purchasingContract,
  cashHandling: cashHandlingContract,
  skills: skillsContract,
  leadCampaigns: leadCampaignsContract,
  leadSteps: leadStepsContract,
  documentRequirements: documentRequirementsContract,
  customerFamily: customerFamilyContract,
  customerAppLanguage: customerAppLanguageContract,
  customerLanguage: customerLanguageContract,
  customerContact: customerContactContract,
  customerGroups: customerGroupsContract,
  customerAadhaar: customerAadhaarContract,
  bankPayouts: bankPayoutsContract,
  banking: bankingContract,
  gatewayCheck: gatewayCheckContract,
  stageRatings: stageRatingsContract,
  customerStageRatings: customerStageRatingsContract,
  serviceVisits: serviceVisitsContract,
  leadIntake: leadIntakeContract,
  engagement: engagementContract,
  dutyPoints: dutyPointsContract,
  liveMap: liveMapContract,
  monthSheet: monthSheetContract,
  projectTeam: projectTeamContract,
  productDatasheet: productDatasheetContract,
  structurePhotos: structurePhotosContract,
  lists: listsContract,
  search: searchContract,
  maps: mapsContract,
  marketing: marketingContract,
  businessSettings: businessSettingsContract,
  projectChanges: projectChangesContract,
  stateSupport: stateSupportContract,
  track: trackContract,
};

export type { AddressPlace, AddressSuggestion } from './maps.contract';
export * from './shared-exports';
export {
  authContract,
  billingContract,
  catalogContract,
  contractorsContract,
  crmContract,
  customerBillingContract,
  customerContract,
  discomContract,
  documentsContract,
  financeContract,
  inventoryContract,
  peopleContract,
  projectsContract,
  quotationsContract,
  reportsContract,
  rewardsContract,
  serviceDeskContract,
  tasksContract,
  workforceContract,
};
