import { afterEach, describe, expect, it, vi } from 'vitest';
import { hasUnsaved, holdUnsaved, leaveSafely, onLeaveAsked } from './leave-page';

describe('leaving a page with unsaved typing', () => {
  let stop = () => {};
  afterEach(() => stop());

  it('goes at once when nothing would be lost', () => {
    const asked = vi.fn();
    stop = onLeaveAsked(asked);
    const go = vi.fn();
    leaveSafely(go);
    expect(go).toHaveBeenCalledOnce();
    expect(asked).not.toHaveBeenCalled();
  });

  it('asks while any form holds typing', () => {
    const asked = vi.fn();
    stop = onLeaveAsked(asked);
    const first = holdUnsaved();
    const second = holdUnsaved();
    first();
    const go = vi.fn();
    leaveSafely(go);
    expect(go).not.toHaveBeenCalled();
    expect(asked).toHaveBeenCalledWith(go);
    second();
    expect(hasUnsaved()).toBe(false);
  });
});
