type Go = () => void;

/** Forms on the page that hold typing nobody saved yet. */
const held = new Set<symbol>();
let ask: ((go: Go) => void) | null = null;

/** Marks one form as holding unsaved typing; returns how to take the mark away. */
export function holdUnsaved(): () => void {
  const mark = Symbol('unsaved');
  held.add(mark);
  return () => {
    held.delete(mark);
  };
}

export const hasUnsaved = (): boolean => held.size > 0;

/** Who asks "Leave without saving?"; one per page. Returns how to stop. */
export function onLeaveAsked(handler: (go: Go) => void): () => void {
  ask = handler;
  return () => {
    if (ask === handler) ask = null;
  };
}

/** Goes on at once, or asks first when typing would be lost. */
export function leaveSafely(go: Go): void {
  if (hasUnsaved() && ask) ask(go);
  else go();
}
