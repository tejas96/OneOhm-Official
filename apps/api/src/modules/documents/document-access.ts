import { isPrivatePaper, PROFILE_PHOTO_CATEGORY, privatePaperReach } from '@oneohm/domain';
import { type Actor, can } from '../../common/auth/actor';

/** The links that decide who may see or change a document. */
export interface DocumentLinks {
  readonly uploadedByUserId: string | null;
  readonly category: string;
  readonly reportKey: string | null;
  readonly projectId: string | null;
  /** The app made this paper itself (quotation, invoice, receipt, work order). */
  readonly madeBySystem: boolean;
  /** The assignee of the linked task, when the document belongs to a task. */
  readonly taskAssigneeId: string | null;
  /** The task is done, or waits for its reviewer: its proof stays as it was handed in. */
  readonly taskHandedIn: boolean;
}

export const isCompanyAsset = (category: string) => category.startsWith('company_');

/** Profile photos show wherever the person does, so anyone signed in may see them. */
export const isProfilePhoto = (category: string) => category === PROFILE_PHOTO_CATEGORY;

/** Staff with `documents.view` see every file; partners and resellers only their own work. */
export const canViewAllDocuments = (actor: Actor) =>
  actor.kind === 'staff' && can(actor, 'documents.view');

/** How far the person's work lets them into customers' ID and bank papers. */
export const privateReachOf = (actor: Pick<Actor, 'capabilities'>) =>
  privatePaperReach((capability) => can(actor, capability));

/** A customer's ID or bank paper this person's work does not need. */
function tooPrivate(actor: Actor, links: DocumentLinks): boolean {
  if (!isPrivatePaper(links)) return false;
  const reach = privateReachOf(actor);
  return reach === 'own' || (reach === 'before_project' && links.projectId !== null);
}

/**
 * Staff with `documents.view` see everything except ID and bank papers their work does not
 * need; everyone else sees the files of the tasks assigned to them and what they uploaded
 * themselves (partner and reseller isolation). Company assets are printed on every
 * quotation, so anyone signed in may see them; so are profile photos.
 */
export function canViewDocument(actor: Actor, links: DocumentLinks): boolean {
  if (isCompanyAsset(links.category) || isProfilePhoto(links.category)) return true;
  if (canViewAllDocuments(actor) && !tooPrivate(actor, links)) return true;
  return links.uploadedByUserId === actor.userId || links.taskAssigneeId === actor.userId;
}

/** Why a file cannot be changed by this person, in plain words; null when it can. */
export function changeProblem(actor: Actor, links: DocumentLinks): string | null {
  if (isCompanyAsset(links.category))
    return can(actor, 'settings.manage') ? null : 'Only an admin changes the company’s files.';
  // An invoice must not leave the customer's folder while Finance still counts it.
  if (links.madeBySystem)
    return 'The app made this paper. Cancel or change it where it was made, for example the invoice in Finance.';
  if (can(actor, 'documents.manage')) return null;
  if (links.taskAssigneeId !== actor.userId) return 'You cannot change this file.';
  return links.taskHandedIn
    ? 'This work is handed in, so its files are locked. Ask the office to send the task back.'
    : null;
}

/** `documents.upload` or `documents.manage`: may add files to any customer or project. */
export const canUploadDocuments = (actor: Actor) =>
  can(actor, 'documents.upload') || can(actor, 'documents.manage');

/** Uploading: the right to upload, or evidence on a task assigned to the person. */
export function canAttach(actor: Actor, taskAssigneeId: string | null): boolean {
  return canUploadDocuments(actor) || (taskAssigneeId !== null && taskAssigneeId === actor.userId);
}

/**
 * Saving a copy (PRD 3.14): `documents.download`, or the person's own work. Opening a
 * file to look at it needs only the right to see it.
 */
export function canDownloadDocument(actor: Actor, links: DocumentLinks): boolean {
  if (!canViewDocument(actor, links)) return false;
  if (isCompanyAsset(links.category)) return true;
  if (can(actor, 'documents.download') || can(actor, 'documents.manage')) return true;
  return links.uploadedByUserId === actor.userId || links.taskAssigneeId === actor.userId;
}

/** Printing and one combined PDF of many files: `documents.print`. */
export const canPrintDocuments = (actor: Actor) =>
  can(actor, 'documents.print') || can(actor, 'documents.manage');

/** One ZIP of many files: `documents.download`. */
export const canDownloadMany = (actor: Actor) =>
  can(actor, 'documents.download') || can(actor, 'documents.manage');

/** The team's own papers are checked as they come in. */
export const checkedBy = (actor: Actor) => ({
  checkedAt: new Date(),
  checkedByUserId: actor.userId,
});
