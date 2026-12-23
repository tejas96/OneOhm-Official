/**
 * One way to count floors. A customer counts every floor of the building ("2 floors" is ground and
 * first). OneOhm saves the floors above the ground floor, because those are the ones cable and
 * material climb: 0 is a building with the ground floor only, "G+1" is 1.
 */
export const floorsAboveGround = (floorsInAll: number): number => Math.max(0, floorsInAll - 1);

/** The customer's own count, in words, for the staff. */
export function floorsInWords(floorsInAll: number, orMore = false): string {
  if (floorsInAll === 1) return 'ground floor only';
  return `${floorsInAll}${orMore ? ' or more' : ''} floors`;
}
