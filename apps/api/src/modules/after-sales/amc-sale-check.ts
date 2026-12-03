/**
 * Why an AMC cannot be sold for this project, or null when it can: an AMC maintains a
 * commissioned system, so it waits until testing and commissioning is done.
 */
export function amcSaleRefusal(
  status: string,
  commissionedOn: string | null,
  startsOn?: string,
): string | null {
  if (status === 'cancelled') return 'This project was cancelled.';
  if (!commissionedOn)
    return 'An AMC can be sold once the system is commissioned. Finish testing and commissioning first.';
  // An AMC cannot cover the years before the system ran: its visits would all be in the past.
  if (startsOn && startsOn < commissionedOn) {
    const day = new Date(`${commissionedOn}T00:00:00Z`).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    });
    return `An AMC starts on or after ${day}, the day the system was commissioned.`;
  }
  return null;
}
