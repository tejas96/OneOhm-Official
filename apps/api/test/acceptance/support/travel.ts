import type { ProjectDetail, TravelClaim, TravelDay } from '@oneohm/api-contracts';
import { LOCATION_CONSENT_VERSION } from '@oneohm/domain';
import { Session } from './http';
import { type OwnPerson, ownPerson } from './people';
import { taskByKey } from './tasks';

/**
 * A staff member's travel for a project (PRD 4.3): consent to location, site check-in
 * and check-out at two of the project's site tasks some kilometres apart, then a travel
 * claim tagged to the project. Location is read only in working hours, so when the suite
 * runs at night the acceptance database's working day is widened while it runs.
 */
const indiaTime = (at: Date = new Date()) =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(at);
export const indiaDate = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
const minutes = (time: string) => {
  const [hours = 0, mins = 0] = time.split(':').map(Number);
  return hours * 60 + mins;
};

interface Policy {
  attendance: { dayStart: string; dayEnd: string };
  travel: { hoursMarginMinutes: number };
}

interface WorkingTime {
  weeklyOff: number[];
  dayStart: string;
  dayEnd: string;
  lunchStart: string | null;
  lunchEnd: string | null;
  holidays: { day: string; name: string }[];
}

/**
 * Runs `work` inside working hours for location, restoring the hours after. The hours are the
 * business hours (Settings → Working time & holidays), so they are widened there.
 *
 * The app judges a reading by the hour it was taken, not the hour it arrived: an automatic
 * check-in keeps its place, and a visit expects a route for its proof, only when the visit
 * began within the hours. So `work` that plants route points back to `sinceMinutes` ago needs
 * that moment within the hours too. In the morning, just after the hours open, now is within
 * them while points of an hour ago are not, so the hours are widened then as well.
 */
export async function inLocationHours<T>(
  admin: Session,
  work: () => Promise<T>,
  sinceMinutes = 0,
): Promise<T> {
  const { policy } = await admin.get<{ policy: Policy }>('/settings/workforce');
  const margin = policy.travel.hoursMarginMinutes;
  const within = (clock: number) =>
    clock >= minutes(policy.attendance.dayStart) - margin &&
    clock <= minutes(policy.attendance.dayEnd) + margin;
  const now = minutes(indiaTime());
  const since = minutes(indiaTime(new Date(Date.now() - sinceMinutes * 60_000)));
  // `since` later on the clock than now: the points began yesterday, before any hours today.
  const open = within(now) && within(since) && since <= now;
  if (open) return work();
  const hours = await admin.get<WorkingTime>('/settings/working-time');
  await admin.put('/settings/working-time', { ...hours, dayStart: '00:00', dayEnd: '23:59' });
  try {
    return await work();
  } finally {
    await admin.put('/settings/working-time', hours);
  }
}

const SANGLI = { latitude: 16.8524, longitude: 74.5815, accuracyM: 12 };
const MIRAJ = { latitude: 16.8222, longitude: 74.6457, accuracyM: 15 };

export interface ProjectTravel {
  person: OwnPerson;
  day: TravelDay;
  /** The answer to a claim made while the day was still running (it must be refused). */
  earlyClaimStatus: number;
  /** The same day after the person ended it: saved, and open for a claim. */
  closedDay: TravelDay;
  claim: TravelClaim;
}

/** Two site visits on the project and an approved travel claim for it. */
export async function claimProjectTravel(
  admin: Session,
  detail: ProjectDetail,
  name: string,
): Promise<ProjectTravel> {
  const person = await ownPerson(admin, name);
  const visits = [
    { task: taskByKey(detail, 'site_survey'), at: SANGLI },
    { task: taskByKey(detail, 'installation_complete'), at: MIRAJ },
  ];
  for (const visit of visits) {
    await admin.post(`/tasks/${visit.task.id}/assign`, { userId: person.id });
  }
  const me = await Session.code(person.phone);
  await me.post('/attendance/consent', { given: true, version: LOCATION_CONSENT_VERSION });
  return inLocationHours(admin, async () => {
    for (const visit of visits) {
      await me.post(`/tasks/${visit.task.id}/site/check-in`, { position: visit.at });
      await me.post(`/tasks/${visit.task.id}/site/check-out`, { position: visit.at });
    }
    const day = await me.get<TravelDay>(`/me/travel?date=${indiaDate()}`);
    // A day is claimed once it is over (live review S5): while it runs the claim is refused.
    const early = await me.raw('POST', '/me/travel-claims', { workDate: indiaDate() });
    // The day may already be open from the first site check-in; then only End duty is needed.
    await me.raw('POST', '/attendance/check-in', {});
    await me.post('/attendance/check-out', {});
    const closedDay = await me.get<TravelDay>(`/me/travel?date=${indiaDate()}`);
    // Ending the day makes the claim by itself (Duty Day step 2); a day with no recorded route
    // is paid on the straight line and waits for a person, so it is decided below.
    const made =
      closedDay.claim?.status === 'pending'
        ? closedDay.claim
        : await me.post<TravelClaim>('/me/travel-claims', {
            workDate: indiaDate(),
            projectId: detail.id,
            note: 'Survey and installation check visits (test)',
          });
    const claim = await admin.post<TravelClaim>(`/travel-claims/${made.id}/decide`, {
      approve: true,
      note: 'Checked against the visits (test)',
    });
    return { person, day, earlyClaimStatus: early.status, closedDay, claim };
  });
}
