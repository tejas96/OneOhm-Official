'use client';

import { CircleAlert } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { useOpenError, valuesIn } from '../../forms';
import { cn } from '../lib/cn';
import { submittedRecently, watchSubmits } from '../lib/recent-submit';

interface FieldContextValue {
  readonly id: string;
  readonly describedBy: string | undefined;
  readonly invalid: boolean;
  readonly required: boolean;
}

const FieldContext = createContext<FieldContextValue | null>(null);

/** Inputs inside a Field pick up its id, description and error state. */
export function useField(): FieldContextValue | null {
  return useContext(FieldContext);
}

interface FieldProps {
  readonly label: ReactNode;
  readonly hint?: ReactNode;
  readonly error?: string | null | undefined;
  readonly required?: boolean;
  /** Hide the label visually but keep it for assistive technology. */
  readonly hideLabel?: boolean;
  readonly className?: string;
  readonly children: ReactNode;
}

export function Field({
  label,
  hint,
  error: given,
  required = false,
  hideLabel = false,
  className,
  children,
}: FieldProps) {
  const id = useId();
  // Counts typing too, for boxes made of several controls whose value is not seen here.
  const [typed, setTyped] = useState(0);
  const error = useOpenError(given, `${valuesIn(children)}#${typed}`);
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;
  const box = useRef<HTMLDivElement>(null);
  const hasError = Boolean(error);
  useEffect(watchSubmits, []);
  // A save that fails on a long form (a sheet with many boxes) can leave the first wrong
  // box off screen, so the Save click looks like it did nothing: bring that box into view.
  // Only right after Save: an error shown while typing must not move the page.
  useEffect(() => {
    const element = box.current;
    const form = element?.closest('form') ?? null;
    if (!hasError || !element || !submittedRecently(form)) return;
    if (form?.querySelector('[data-field-error]') !== element) return;
    const { top, bottom } = element.getBoundingClientRect();
    if (top >= 80 && bottom <= window.innerHeight - 80) return; // Already in plain view.
    element.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  }, [hasError]);
  return (
    <FieldContext.Provider value={{ id, describedBy, invalid: hasError, required }}>
      <div
        ref={box}
        data-field-error={hasError ? '' : undefined}
        onInput={given ? () => setTyped((count) => count + 1) : undefined}
        className={cn('flex flex-col gap-1.5', className)}
      >
        <label htmlFor={id} className={cn('type-label text-ink-muted', hideLabel && 'sr-only')}>
          {label}
          {required && <span className="ml-0.5 text-ink-faint">(required)</span>}
        </label>
        {children}
        {hint && !error && (
          <p id={hintId} className="type-body-sm text-ink-faint">
            {hint}
          </p>
        )}
        <AnimatePresence initial={false}>
          {error && (
            <motion.p
              key="error"
              id={errorId}
              role="alert"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex items-start gap-1.5 type-body-sm text-overdue"
            >
              <CircleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
              {error}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </FieldContext.Provider>
  );
}

/** Shared look of text-like controls: paper well, hairline, accent focus. */
export const controlSurface = cn(
  'w-full rounded-md border border-rule bg-raised text-ink shadow-[inset_0_1px_0_rgb(0_0_0/0.02)]',
  'placeholder:text-ink-faint transition-[border-color,box-shadow] duration-(--duration-fast) ease-standard',
  'hover:border-ink-faint focus-visible:border-accent focus-visible:outline-none',
  'focus-visible:ring-[3px] focus-visible:ring-accent/20',
  'aria-invalid:border-overdue aria-invalid:focus-visible:ring-overdue/20',
  'disabled:cursor-not-allowed disabled:bg-sunken disabled:text-ink-faint',
);
