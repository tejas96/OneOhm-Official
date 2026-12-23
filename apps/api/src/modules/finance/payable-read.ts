import type { Payable } from '@oneohm/api-contracts';
import { type DatabaseExecutor, payables, projects, travelClaims, users } from '@oneohm/database';
import { todayIn } from '@oneohm/shared';
import { asc, desc, eq, inArray, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { notFound } from '../../common/http/errors';
import { openAdvancesFor } from './bill-open-advances';
import { presentPayable as present } from './payable-view';

export type BillFilter = 'open' | 'pending' | 'approved' | 'paid' | 'cancelled' | 'all';

const claimProject = alias(projects, 'claim_project');

/** A bill with its own project and, for a travel claim, the claim's project (a join). */
const BILL_COLUMNS = {
  payable: payables,
  code: projects.code,
  claimProjectId: travelClaims.projectId,
  claimCode: claimProject.code,
  approver: users.fullName,
};

const projectOf = (row: {
  payable: typeof payables.$inferSelect;
  code: string | null;
  claimProjectId: string | null;
  claimCode: string | null;
}) =>
  row.payable.projectId
    ? { id: row.payable.projectId, code: row.code }
    : { id: row.claimProjectId, code: row.claimCode };

export async function listBills(db: DatabaseExecutor, status: BillFilter): Promise<Payable[]> {
  const filter: SQL | undefined =
    status === 'all'
      ? undefined
      : status === 'open'
        ? inArray(payables.status, ['pending', 'approved'])
        : eq(payables.status, status);
  const rows = await db
    .select(BILL_COLUMNS)
    .from(payables)
    .leftJoin(projects, eq(projects.id, payables.projectId))
    .leftJoin(travelClaims, eq(travelClaims.payableId, payables.id))
    .leftJoin(claimProject, eq(claimProject.id, travelClaims.projectId))
    .leftJoin(users, eq(users.id, payables.approvedByUserId))
    .where(filter)
    .orderBy(
      status === 'paid' ? desc(payables.paidOn) : asc(payables.dueOn),
      asc(payables.createdAt),
    );
  const today = todayIn();
  const open = await openAdvancesFor(
    db,
    rows.filter((row) => row.payable.status === 'pending').map((row) => row.payable.id),
  );
  return rows.map((row) =>
    present(row.payable, projectOf(row), row.approver, today, open.get(row.payable.id)),
  );
}

export async function readBill(db: DatabaseExecutor, id: string): Promise<Payable> {
  const [row] = await db
    .select(BILL_COLUMNS)
    .from(payables)
    .leftJoin(projects, eq(projects.id, payables.projectId))
    .leftJoin(travelClaims, eq(travelClaims.payableId, payables.id))
    .leftJoin(claimProject, eq(claimProject.id, travelClaims.projectId))
    .leftJoin(users, eq(users.id, payables.approvedByUserId))
    .where(eq(payables.id, id))
    .limit(1);
  if (!row) throw notFound('That bill');
  const open = await openAdvancesFor(db, row.payable.status === 'pending' ? [id] : []);
  return present(row.payable, projectOf(row), row.approver, todayIn(), open.get(id));
}
