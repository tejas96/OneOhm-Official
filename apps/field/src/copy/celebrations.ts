/** English (India) copy for the birthdays and work anniversaries card on Today (spec 2026-12-07). */
const years = (count: number) => (count === 1 ? '1 year' : `${count} years`);

export const CELEBRATIONS = {
  overline: 'CELEBRATIONS',
  birthdayToday: (name: string) => `Happy birthday, ${name}!`,
  anniversaryToday: (name: string, count: number) =>
    `${name} completes ${years(count)} with OneOhm today`,
  soon: 'Next 7 days',
  birthday: 'Birthday',
  anniversary: (count: number) => `${years(count)} with OneOhm`,
} as const;
