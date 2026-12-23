import { Children, isValidElement, type ReactNode, useState, useSyncExternalStore } from 'react';

/**
 * Red text under a box is of two kinds. One is about what is typed now ("IFSC has 11
 * letters") and stays until it is right. The other is what a save said ("Pick a vendor"):
 * it is old news once the box changes, so it goes until the next save (QA A-62).
 * This keeps the texts of the second kind, for the web's Field and the apps' Field.
 */
const texts = new Set<string>();
const MAX_TEXTS = 500;
const listeners = new Set<() => void>();
let saves = 0;

/** A save was refused: these are its field messages. Shows them again on unchanged boxes. */
export function noteSaveErrors(errors: Readonly<Record<string, string | undefined>>): void {
  const found = Object.values(errors).filter((text): text is string => Boolean(text));
  if (found.length === 0) return;
  if (texts.size > MAX_TEXTS) texts.clear();
  for (const text of found) texts.add(text);
  saves += 1;
  for (const listener of listeners) listener();
}

export const isSaveError = (text: string): boolean => texts.has(text);

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const savesNow = () => saves;

/** What a control holds, as text that can be compared. */
export function valueText(value: unknown): string {
  if (value === undefined) return '';
  if (typeof value === 'object' && value !== null) {
    try {
      return JSON.stringify(value);
    } catch {
      return 'object';
    }
  }
  return String(value);
}

/** The values of the controls right inside a Field (`value` or `checked`). */
export function valuesIn(children: ReactNode): string {
  return Children.toArray(children)
    .map((child) => {
      if (!isValidElement(child)) return '';
      const props = child.props as { value?: unknown; checked?: unknown };
      return valueText(props.value ?? props.checked);
    })
    .join('|');
}

/** The error to show for a box holding `value`: none when it is a save's and the box changed. */
export function useOpenError(
  error: string | null | undefined,
  value: string,
): string | null | undefined {
  const save = useSyncExternalStore(subscribe, savesNow, savesNow);
  const [seen, setSeen] = useState({ error, value, save });
  if (seen.error !== error || seen.save !== save) {
    setSeen({ error, value, save });
    return error;
  }
  return error && isSaveError(error) && seen.value !== value ? undefined : error;
}
