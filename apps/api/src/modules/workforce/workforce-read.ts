import type {
  AttendanceDay,
  LeaveBalance,
  LeaveRequestRecord,
  PointsEntry,
} from '@oneohm/api-contracts';
import {
  attendanceDays,
  type DatabaseExecutor,
  leaveRequests,
  pointsEntries,
  users,
  workLocations,
} from '@oneohm/database';
import { leaveIsPaid, type WorkforcePolicy } from '@oneohm/domain';
import { and, desc, eq, inArray, isNull, type SQL } from 'drizzle-orm';
import { userRefOf } from '../../common/photo-url';
import { conditionsFor } from './device-conditions';

type LeaveRow = typeof leaveRequests.$inferSelect;

interface Named {
  readonly fullName: string;
  readonly avatar: string | null;
}

/** Names and photos for the people a set of rows mentions. */
async function namesOf(db: DatabaseExecutor, ids: readonly (string | null)[]) {
  const wanted = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  if (wanted.length === 0) return new Map<string, Named>();
  const rows = await db
    .select({ id: users.id, fullName: users.fullName, avatar: users.avatarDocumentId })
    .from(users)
    .where(inArray(users.id, wanted));
  return new Map(rows.map((row) => [row.id, row]));
}

const personOf = (names: Map<string, Named>, id: string) =>
  userRefOf(id, names.get(id)?.fullName ?? '', names.get(id)?.avatar);

const ref = (names: Map<string, Named>, id: string | null) => (id ? personOf(names, id) : null);

export async function readLeave(
  db: DatabaseExecutor,
  policy: WorkforcePolicy,
  where?: SQL,
): Promise<LeaveRecordWithRow[]> {
  const rows = await db
    .select()
    .from(leaveRequests)
    .where(where)
    .orderBy(desc(leaveRequests.fromDate));
  const names = await namesOf(
    db,
    rows.flatMap((row) => [row.userId, row.backupUserId, row.decidedByUserId]),
  );
  return rows.map((row) => ({ row, record: presentLeave(row, names, policy) }));
}

export interface LeaveRecordWithRow {
  readonly row: LeaveRow;
  readonly record: LeaveRequestRecord;
}

function presentLeave(
  row: LeaveRow,
  names: Map<string, Named>,
  policy: WorkforcePolicy,
): LeaveRequestRecord {
  return {
    id: row.id,
    user: personOf(names, row.userId),
    leaveType: row.leaveType,
    leaveLabel:
      policy.leaveTypes.find((type) => type.key === row.leaveType)?.label ?? row.leaveType,
    fromDate: row.fromDate,
    toDate: row.toDate,
    halfDay: row.halfDay,
    halfDays: row.halfDays,
    reason: row.reason,
    emergency: row.emergency,
    backup: ref(names, row.backupUserId),
    handoverNote: row.handoverNote,
    coverAnswer: row.coverAnswer,
    coverNote: row.coverNote,
    coverAnsweredAt: row.coverAnsweredAt?.toISOString() ?? null,
    status: row.status,
    decidedBy: ref(names, row.decidedByUserId),
    decisionNote: row.decisionNote,
    tasksHandedOver: row.tasksHandedOver,
    handoverSkipped: row.handoverSkipped,
    clashes: { backupAway: [], covering: [] },
    createdAt: row.createdAt.toISOString(),
  };
}

/** Allowance, used (approved) and waiting (pending) per kind of leave, for one year. */
export function balancesOf(
  policy: WorkforcePolicy,
  rows: readonly LeaveRow[],
  year: string,
): LeaveBalance[] {
  const inYear = rows.filter((row) => row.fromDate.startsWith(year));
  const sum = (key: string, status: LeaveRow['status']) =>
    inYear
      .filter((row) => row.leaveType === key && row.status === status)
      .reduce((total, row) => total + row.halfDays, 0);
  return policy.leaveTypes.map((type) => ({
    leaveType: type.key,
    label: type.label,
    allowedHalfDays: type.daysPerYear * 2,
    paid: leaveIsPaid(type),
    usedHalfDays: sum(type.key, 'approved'),
    pendingHalfDays: sum(type.key, 'pending'),
  }));
}

export async function readPoints(
  db: DatabaseExecutor,
  where?: SQL,
  limit = 200,
): Promise<PointsEntry[]> {
  const rows = await db
    .select({ entry: pointsEntries, fullName: users.fullName, avatar: users.avatarDocumentId })
    .from(pointsEntries)
    .innerJoin(users, eq(users.id, pointsEntries.userId))
    .where(where)
    .orderBy(desc(pointsEntries.createdAt))
    .limit(limit);
  return rows.map(({ entry, fullName, avatar }) => ({
    id: entry.id,
    user: userRefOf(entry.userId, fullName, avatar),
    points: entry.points,
    reason: entry.reason,
    sourceType: entry.sourceType,
    status: entry.status,
    createdAt: entry.createdAt.toISOString(),
  }));
}

type DayRow = typeof attendanceDays.$inferSelect;

function presentDay(
  day: DayRow,
  place: string | null,
  device: AttendanceDay['device'],
): AttendanceDay {
  return {
    workDate: day.workDate,
    checkInAt: day.checkInAt.toISOString(),
    checkOutAt: day.checkOutAt?.toISOString() ?? null,
    late: day.late,
    // An unsure reading (accuracy too poor to tell) has no verdict, so it shows no place.
    place:
      place && day.checkInDistanceM !== null && day.checkInInside !== null
        ? { name: place, inside: day.checkInInside, distanceM: day.checkInDistanceM }
        : null,
    checkOutInside: day.checkOutInside,
    corrected: day.correctedAt !== null,
    device,
    autoFromSite: day.autoFromSite,
    autoClosed: day.autoClosedAt !== null,
  };
}

/** Attendance for some people on one day, by person. */
export async function readDays(
  db: DatabaseExecutor,
  workDate: string,
  userIds?: readonly string[],
): Promise<Map<string, AttendanceDay>> {
  const filter =
    userIds && userIds.length > 0
      ? and(eq(attendanceDays.workDate, workDate), inArray(attendanceDays.userId, [...userIds]))
      : eq(attendanceDays.workDate, workDate);
  const rows = await db
    .select({ day: attendanceDays, place: workLocations.name })
    .from(attendanceDays)
    .leftJoin(workLocations, eq(workLocations.id, attendanceDays.checkInLocationId))
    .where(filter);
  const devices = await conditionsFor(
    db,
    rows.map(({ day }) => day.id),
    'check_in',
  );
  return new Map(
    rows.map(({ day, place }) => [day.userId, presentDay(day, place, devices.get(day.id) ?? null)]),
  );
}

/**
 * The person's latest day that was started and not ended, whatever its date (live review
 * A2): a night shift, or a check-out forgotten until after midnight, is still theirs to end.
 */
export async function readOpenDay(
  db: DatabaseExecutor,
  userId: string,
): Promise<AttendanceDay | null> {
  const [row] = await db
    .select({ day: attendanceDays, place: workLocations.name })
    .from(attendanceDays)
    .leftJoin(workLocations, eq(workLocations.id, attendanceDays.checkInLocationId))
    .where(and(eq(attendanceDays.userId, userId), isNull(attendanceDays.checkOutAt)))
    .orderBy(desc(attendanceDays.workDate))
    .limit(1);
  if (!row) return null;
  const devices = await conditionsFor(db, [row.day.id], 'check_in');
  return presentDay(row.day, row.place, devices.get(row.day.id) ?? null);
}
