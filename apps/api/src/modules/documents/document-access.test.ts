import type { Capability, RoleKind } from '@oneohm/domain';
import { describe, expect, it } from 'vitest';
import type { Actor } from '../../common/auth/actor';
import {
  canAttach,
  canDownloadDocument,
  canDownloadMany,
  canPrintDocuments,
  canViewDocument,
  changeProblem,
  type DocumentLinks,
} from './document-access';

const actor = (kind: RoleKind, capabilities: readonly Capability[], userId = 'me'): Actor =>
  ({ userId, kind, capabilities: new Set(capabilities) }) as unknown as Actor;

const file = (overrides: Partial<DocumentLinks> = {}): DocumentLinks => ({
  uploadedByUserId: 'someone',
  category: 'electricity_bill',
  taskAssigneeId: null,
  reportKey: null,
  projectId: 'project',
  madeBySystem: false,
  taskHandedIn: false,
  ...overrides,
});

describe('document rights (PRD 3.14)', () => {
  it('lets a viewer look but not download without documents.download', () => {
    const viewer = actor('staff', ['documents.view']);
    expect(canDownloadDocument(viewer, file())).toBe(false);
    expect(canDownloadMany(viewer)).toBe(false);
    expect(canPrintDocuments(viewer)).toBe(false);
  });

  it('lets download and print be granted on their own', () => {
    const clerk = actor('staff', ['documents.view', 'documents.download', 'documents.print']);
    expect(canDownloadDocument(clerk, file())).toBe(true);
    expect(canDownloadMany(clerk)).toBe(true);
    expect(canPrintDocuments(clerk)).toBe(true);
  });

  it('always lets people download their own uploads and task evidence', () => {
    const crew = actor('partner', ['documents.view']);
    expect(canDownloadDocument(crew, file({ uploadedByUserId: 'me' }))).toBe(true);
    expect(canDownloadDocument(crew, file({ taskAssigneeId: 'me' }))).toBe(true);
    expect(canDownloadDocument(crew, file())).toBe(false);
  });

  it('allows upload with documents.upload, or evidence on your own task', () => {
    expect(canAttach(actor('staff', ['documents.upload']), null)).toBe(true);
    expect(canAttach(actor('staff', ['documents.view']), null)).toBe(false);
    expect(canAttach(actor('partner', []), 'me')).toBe(true);
  });

  it('treats documents.manage as every document right', () => {
    const manager = actor('staff', ['documents.view', 'documents.manage']);
    expect(canAttach(manager, null)).toBe(true);
    expect(canDownloadDocument(manager, file())).toBe(true);
    expect(canPrintDocuments(manager)).toBe(true);
  });
});

describe('ID and bank papers (QA A-79)', () => {
  const kyc = file({ category: 'customer_kyc' });

  it('stay closed to staff whose work does not need them', () => {
    const store = actor('staff', ['documents.view', 'documents.download', 'projects.view_all']);
    expect(canViewDocument(store, kyc)).toBe(false);
    expect(canDownloadDocument(store, file({ category: 'bank_loan' }))).toBe(false);
    expect(canViewDocument(store, file({ category: 'electricity_bill' }))).toBe(true);
  });

  it('open to the people who work with them, whoever added them, and the task’s person', () => {
    expect(canViewDocument(actor('staff', ['documents.view', 'loans.manage']), kyc)).toBe(true);
    const clerk = actor('staff', ['documents.view']);
    expect(canViewDocument(clerk, { ...kyc, uploadedByUserId: 'me' })).toBe(true);
    expect(canViewDocument(clerk, { ...kyc, taskAssigneeId: 'me' })).toBe(true);
  });

  it('open to sales only while there is no project yet', () => {
    const sales = actor('staff', ['documents.view', 'customers.manage']);
    expect(canViewDocument(sales, { ...kyc, projectId: null })).toBe(true);
    expect(canViewDocument(sales, kyc)).toBe(false);
  });
});

describe('changing a file', () => {
  const crew = actor('partner', []);
  const manager = actor('staff', ['documents.manage']);

  it('lets the task’s person change its proof until it is handed in (QA A-44)', () => {
    expect(changeProblem(crew, file({ taskAssigneeId: 'me' }))).toBeNull();
    expect(changeProblem(crew, file({ taskAssigneeId: 'me', taskHandedIn: true }))).toMatch(
      /locked/,
    );
    expect(changeProblem(crew, file())).toMatch(/cannot change/);
  });

  it('never lets anyone remove a paper the app made (QA A-97)', () => {
    expect(changeProblem(manager, file())).toBeNull();
    expect(changeProblem(manager, file({ madeBySystem: true }))).toMatch(/Finance/);
  });
});
