/** Schemas and types other apps import straight from a module contract. */

export { type PropertyInput, propertyInputSchema } from '../schemas/property-input.schema';
export type { IfscBranch, IfscLookup } from './banking.contract';
export {
  type ContractorInput,
  contractorInputSchema,
  contractorPatchSchema,
} from './contractors.contract';
export { type CustomerPayLink, customerPayLinkSchema } from './customer-pay.contract';
export { type ReportSetting, reportSettingSchema } from './document-requests.contract';
export {
  type LeadOwner,
  leadOwnerSchema,
  type PhoneMatch,
  phoneMatchSchema,
  type WebsiteLeadInput,
  websiteLeadInputSchema,
} from './lead-intake.contract';
export {
  REPORT_KEYS,
  type ReportKey,
  type ReportOverview,
  reportKeySchema,
  reportOverviewSchema,
} from './reports.contract';
export { type TrackView, trackViewSchema } from './track.contract';
