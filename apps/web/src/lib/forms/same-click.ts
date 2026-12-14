/** Nobody reads a question faster than this: an answer within it is a double click. */
const READ_MS = 1_000;

/** True while an answer to something shown at `shownAt` still belongs to the click before it. */
export const isSameClick = (shownAt: number, now: number): boolean => now - shownAt < READ_MS;
