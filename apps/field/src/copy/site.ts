/** English (India) copy for site check-ins, location status and travel claims. */
const distance = (metres: number) =>
  metres < 1000 ? `${metres} m` : `${(metres / 1000).toFixed(1)} km`;

const duration = (minutes: number) => {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
};

export const TRACKING = {
  on: 'Location on during work',
  noConsent: 'Location off: not shared',
  policyOff: 'Location off for everyone',
  // Short enough for a phone pill; the working hours show on the card itself.
  outsideHours: 'Location off outside work hours',
  explainOn: 'Recorded only while you are on duty: from check-in to check-out.',
} as const;

export const SITE = {
  title: 'At the site',
  kinds: {
    survey: 'Site survey',
    installation: 'Installation work',
    inspection: 'Inspection',
    service: 'Service visit',
  },
  checkIn: 'Check in at site',
  checkOut: 'Check out of site',
  finding: (metres: number | null) =>
    metres === null ? 'Finding your location…' : `Finding your location… ${Math.round(metres)} m`,
  inSince: (time: string) => `Checked in at ${time}`,
  visit: (from: string, to: string, minutes: number) => `${from} to ${to} · ${duration(minutes)}`,
  fromSite: (metres: number) => `${distance(metres)} from the site`,
  far: (metres: number) => `${distance(metres)} from the saved site. Your manager sees this flag.`,
  farBadge: 'Far from site',
  notShared: 'Location not shared',
  siteUnknown: 'This site has no saved location yet.',
  saveSite: 'Save this spot as the site location',
  siteSaved: 'Site location saved.',
  pinRoof: 'Pin the roof',
  movePin: 'Move the roof pin',
  pinNeedsLocation: 'Share your location to pin the roof.',
  pinned: 'Roof pinned',
  pinnedFlagged: 'Roof pinned. The office will check it.',
  pinWaiting: 'Roof pin waiting for signal',
  navigate: 'Navigate',
  elsewhere: (task: string) => `You are still checked in for ${task}.`,
  checkOutElsewhere: (task: string) => (task ? `Check out of ${task}` : 'Check out of that visit'),
  checkedIn: 'Checked in at the site.',
  checkedOut: 'Checked out of the site.',
  past: 'Earlier visits',
  noFix: 'Your location could not be read. The visit is saved without it.',
  denied: 'Location is off for OneOhm. The visit is saved without it.',
  done: 'This task is complete.',
} as const;

/** Automatic site visits: the phone's site fence and the Today card (Duty Day step 3). */
export const FENCE = {
  checkedIn: (label: string, time: string) => `At ${label}, checked in ${time}`,
  leftTitle: (label: string) => `Left ${label}. Job not finished, why?`,
  leftBody: 'Tell your manager in one tap.',
  near: (first: string, second: string) => `You are near ${first} and ${second}. Tap to check in.`,
  byHand: (label: string) => `Could not check you in automatically at ${label}. Check in by hand.`,
  reasons: {
    come_back_later: 'Come back later',
    need_material: 'Need material',
    customer_not_home: 'Customer not home',
  },
  reasonSaved: 'Noted. Your manager is told.',
  reasonFailed: 'Could not send the reason. Open the job and try again.',
  atSite: (label: string, time: string) => `At ${label} since ${time}`,
  auto: 'Checked in automatically',
  openJob: 'Open job',
  addPhoto: 'Add photo',
  complete: 'Complete',
} as const;

/** The satellite map for pinning the roof. */
export const PIN = {
  title: 'Pin the roof',
  hint: 'Move the map so the pin sits on the roof.',
  close: 'Close the map',
  loading: 'Loading the map…',
  saved: 'Saved site location',
  confirm: 'This is the roof',
  useGps: 'Use my GPS reading',
  failed: 'Map not loading. Use my GPS reading',
  failedSaved: 'Map not loading.',
  keepSaved: 'Keep the saved location',
  closeShort: 'Close',
} as const;

export const TRAVEL = {
  link: 'Travel and claims',
  title: 'Travel',
  overline: 'SITE VISITS',
  loading: 'Loading your travel',
  days: { today: 'Today', yesterday: 'Yesterday' },
  pickDay: 'Day',
  route: 'Route',
  routeHint:
    'Straight line from where your duty started, through each site, to where it ended. Your paid km are shown below.',
  paid: (metres: number) => `Paid ${distance(metres)}`,
  paidFrom: {
    route: 'from your route',
    // QA F54: points may still be on the phone, waiting to upload; "not recorded" was wrong.
    straight: 'straight line, until your route reaches the office',
  },
  commute: (metres: number) => `Less ${distance(metres)} for the commute.`,
  capped: 'Your route was much longer than the straight line, so the paid km were cut.',
  autoNote: {
    approved: 'Approved automatically',
    sent: 'Sent for approval automatically',
    ready: 'Made for you. It will be approved tomorrow morning if everything checks out.',
  },
  unpaidLeg: 'No location at one end, not paid',
  total: (metres: number, rate: string, amount: string) =>
    `${distance(metres)} at ${rate}/km = ${amount}`,
  noVisits: 'No site check-ins on this day.',
  unlocated: (count: number) =>
    count === 1
      ? '1 visit had no location, so it is left out of the distance.'
      : `${count} visits had no location, so they are left out of the distance.`,
  note: 'Note for your manager',
  noteHint: 'For example: two trips to the same site.',
  project: 'Project',
  projectHint: 'The travel counts in this project’s cost.',
  noProject: 'None',
  forProject: (code: string) => `For ${code}`,
  claimedFor: (amount: string, metres: number) => `Claimed ${amount} for ${distance(metres)}`,
  claim: 'Claim reimbursement',
  claimed: 'Claim sent for approval.',
  cancel: 'Cancel claim',
  cancelled: 'Claim cancelled.',
  nothingToClaim: 'Nothing to claim on this day.',
  endDayToClaim: 'End your day to claim.',
  mine: 'Your claims',
  noClaims: 'Claims you make show here.',
  status: {
    pending: 'Waiting for approval',
    approved: 'Approved, payment due',
    paid: 'Paid',
    rejected: 'Declined',
    cancelled: 'Cancelled',
  },
  decisionNote: (note: string) => `Note: ${note}`,
  voided: (reason: string) =>
    `Cancelled by your approver: ${reason}. You can claim this day again.`,
  distance,
} as const;
