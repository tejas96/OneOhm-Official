/**
 * Which form was submitted last, and when. An error that appears right after Save is
 * brought into view; the same error appearing while someone types must not move the page.
 */
let last: { readonly form: HTMLFormElement; readonly at: number } | null = null;
let listening = false;

/** Starts watching submits once per page (capture phase, so React handlers do not hide it). */
export function watchSubmits(): void {
  if (listening || typeof document === 'undefined') return;
  listening = true;
  document.addEventListener(
    'submit',
    (event) => {
      if (event.target instanceof HTMLFormElement) last = { form: event.target, at: Date.now() };
    },
    true,
  );
}

/** True when this form was submitted in the last few seconds. */
export function submittedRecently(form: HTMLFormElement | null, withinMs = 5000): boolean {
  return form !== null && last?.form === form && Date.now() - last.at < withinMs;
}
