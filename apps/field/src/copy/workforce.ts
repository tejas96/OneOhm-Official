/** English (India) copy for attendance, leave and points in the field app. */
const days = (halves: number) => {
  const value = halves / 2;
  return `${Number.isInteger(value) ? value : value.toFixed(1)} ${value === 1 ? 'day' : 'days'}`;
};

export const ATTENDANCE = {
  title: 'Attendance',
  notIn: 'You have not checked in yet.',
  checkIn: 'Check in',
  checkOut: 'Check out',
  checkingIn: 'Checking in',
  inAt: (time: string) => `In at ${time}`,
  outAt: (time: string) => `Out at ${time}`,
  late: 'Late',
  corrected: 'Corrected',
  dayDone: 'Done for today.',
  hours: (start: string, end: string) => `Working day ${start} to ${end}`,
  at: (place: string, inside: boolean, metres: number) =>
    inside ? `At ${place}` : `${metres} m from ${place}`,
  noPlace: 'Location not shared',
  correction: 'Wrong time? Ask for a correction',
  consentTitle: 'Record your route while you are on duty?',
  /** Shown on top when the person agreed to older words: the words changed, so they are asked again. */
  consentChanged: 'We changed how location works. Please read this and answer again.',
  /**
   * The consent words, version 4 (LOCATION_CONSENT_VERSION in @oneohm/domain). Change
   * them only together with that version, so everyone is asked again. The 2 minutes and
   * 100 m are the recording settings in features/duty/duty-settings.ts.
   */
  consentBody: (days: number, ios: boolean) =>
    `While you are on duty, from check-in (Start) to check-out (End), OneOhm records where you are about every 100 metres you move${ios ? '' : ', at most once every 2 minutes'}. It keeps recording in the background; ${ios ? 'if you force-close the app, it stops until you open it again' : 'if a battery saver closes the app, it stops until you open it again'}. It stops when you end duty. Your managers can see it. It also reads your location when you check in or out and when you take a site photo. Nothing is recorded before you start or after you end duty. The location is deleted after ${days} days.`,
  allow: 'Share during work',
  notNow: 'Not now',
  locationTitle: 'Location during work',
  sharing: 'Location recorded while you are on duty',
  notSharing: 'Location not shared. You can still check in.',
  stopSharing: 'Stop sharing',
  noFix: 'Your location could not be read. You are checked in without it.',
  permissionDenied: 'Location is off for OneOhm. You are checked in without it.',
  notSaved: {
    no_reading: 'Your location was not sent, so this is saved without it.',
    no_consent: 'Location sharing is off, so this is saved without your location.',
    policy_off: 'Location is not needed for you right now. This is saved without it.',
    outside_hours: 'This is outside working hours, so your location was not saved.',
  },
  fenceOutside: 'Saved. You seem to be away from your usual place. Your manager can see this.',
  fenceUnsure: 'Saved. We are not sure where you are, as the location is not very accurate.',
  stillIn: (when: string) => `Still checked in from ${when}`,
  confirmOutTitle: 'End your day?',
  confirmOutBody: 'You can resume today.',
  confirmOutYes: 'End day',
  confirmOutNo: 'Keep working',
  resume: 'Resume duty',
  resumed: 'Welcome back. Your day is open again.',
  autoClosed: 'Your day ended automatically because you did not check out.',
  fixTimes: 'Fix times',
  queuedToast: 'Saved, will send when online.',
  queued: (time: string) => `Saved at ${time}. Will send when you are online.`,
  sentLater: 'Your saved attendance was sent.',
  tapTooOld: (kind: 'in' | 'out', time: string) =>
    `${kind === 'in' ? 'Check-in' : 'Check-out'} from ${time} was too old to send. Ask for a correction.`,
} as const;

export const CORRECTION = {
  title: 'Ask for a correction',
  description: 'Say what the times should be. Your manager approves it.',
  checkIn: 'Check-in time',
  checkOut: 'Check-out time',
  timeHint: 'As HH:MM, for example 09:25',
  reason: 'What happened?',
  reasonHint: 'For example: phone battery died at the site.',
  send: 'Send for approval',
  sent: 'Sent for approval.',
  badTime: 'Use HH:MM, for example 09:25.',
  notYet: 'This time has not come yet.',
  outBeforeIn: 'Check-out must be after check-in.',
  day: 'Which day?',
  today: 'Today',
  yesterday: 'Yesterday',
  otherDay: 'Another day',
  dayHint: (days: number) => `Any day in the last ${days} days, as YYYY-MM-DD.`,
  badDay: (days: number) => `Pick a day from the last ${days} days, up to today.`,
  pendingExists:
    'You already asked for a correction for that day. Wait for your manager to decide.',
} as const;

export const LEAVE = {
  tab: 'Leave',
  overline: 'TIME OFF',
  title: 'Leave',
  loading: 'Loading your leave',
  left: (halves: number) => days(halves),
  daysLeft: 'left',
  unpaidTaken: 'unpaid, this year',
  usedPending: (used: number, pending: number) =>
    pending > 0 ? `${days(used)} used · ${days(pending)} waiting` : `${days(used)} used`,
  request: 'Request leave',
  emptyTitle: 'No leave planned',
  emptyBody: 'Requests and approved leave show here.',
  cancel: 'Cancel request',
  cancelled: 'Request cancelled.',
  cancelConfirm: {
    title: 'Cancel this leave?',
    body: 'Your manager is told. To take these days later, ask again.',
    yes: 'Cancel leave',
    no: 'Keep it',
  },
  status: {
    pending: 'Waiting for approval',
    approved: 'Approved',
    rejected: 'Declined',
    cancelled: 'Cancelled',
  },
  days,
  handedOver: (count: number) =>
    count === 1 ? '1 task handed to your backup' : `${count} tasks handed to your backup`,
  emergencyBadge: 'Emergency',
} as const;

export const COVER = {
  title: 'ASKED TO COVER',
  for: (name: string) => `For ${name}`,
  handover: 'Their note',
  accept: 'Accept',
  decline: 'Decline',
  youAccepted: 'You accepted',
  youDeclined: 'You declined',
  note: 'Your note',
  notePlaceholder: 'Say why you cannot cover',
  acceptTitle: 'Accept cover?',
  declineTitle: 'Decline cover?',
  acceptBody: 'Their work moves to you only when the leave is approved.',
  declineBody: 'Say why. They will ask someone else.',
  answered: 'Thanks, your answer is sent.',
  waiting: (name: string) => `Waiting for ${name}`,
  accepted: (name: string) => `${name} accepted`,
  declined: (name: string) => `${name} declined`,
  askElse: 'Ask someone else',
  askElseTitle: 'Who else can cover?',
  askElseBody: 'They are asked first. Your manager approves after they say yes.',
  asked: 'Asked. You will hear their answer.',
  none: 'Nobody else shares this work right now.',
} as const;

export const REQUEST_LEAVE = {
  pickDays: 'Pick the days first.',
  title: 'Request leave',
  kind: 'Kind of leave',
  from: 'First day',
  to: 'Last day',
  halfDay: 'Half day',
  fullDay: 'Full day',
  length: 'How long',
  emergency: 'Emergency leave',
  requestKind: 'Planned or emergency',
  planned: 'Planned',
  emergencyShort: 'Emergency',
  emergencyHint: 'Already away, or more than your balance. HR settles it.',
  reason: 'Reason',
  impactTitle: 'What this leave means',
  counted: (halves: number) => `${days(halves)} of leave`,
  after: (halves: number) =>
    halves < 0 ? `${days(-halves)} over your balance` : `${days(halves)} left after this`,
  /** Leave across New Year takes from both years. */
  inYear: (year: number, halves: number, after: number) =>
    `${year}: ${days(halves)}, ${after < 0 ? `${days(-after)} over your balance` : `${days(after)} left after this`}`,
  unpaid: (halves: number) => `Unpaid leave: ${days(halves)}. Not paid on your month sheet.`,
  overlap: 'You already have leave on some of these days.',
  holidays: (names: string) => `Not counted, holiday: ${names}.`,
  noWorkingDays: 'These dates are all weekly offs or holidays. Pick other days.',
  offTag: 'Off',
  holidayTag: 'Holiday',
  workTitle: 'WORK DUE DURING THIS TIME',
  noWork: 'Nothing of yours is due in these days.',
  dueOn: (project: string, date: string) => `${project} · due ${date}`,
  backupTitle: 'WHO COULD COVER IT',
  backupHint: 'Your manager sees this. Tasks move to them only when the leave is approved.',
  openTasks: (count: number) => (count === 1 ? '1 open task' : `${count} open tasks`),
  noBackup: 'No one shares this work right now. Your manager will arrange cover.',
  handover: 'Handover note',
  handoverHint: 'Where things are, who to call, what is pending.',
  send: 'Send request',
  sent: 'Leave requested. You will hear when it is decided.',
  checking: 'Checking',
} as const;
