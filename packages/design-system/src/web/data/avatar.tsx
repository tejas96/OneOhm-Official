'use client';

import { useState } from 'react';
import { cn } from '../lib/cn';

interface AvatarProps {
  readonly name: string;
  /** Picks one of the project swatches so the same person keeps the same colour. */
  readonly swatch?: number;
  /** A ready-to-load photo address; the initials show when it is missing or fails. */
  readonly photoUrl?: string | null | undefined;
  readonly size?: 'sm' | 'md' | 'lg';
  readonly className?: string | undefined;
}

const SWATCH_CLASSES = [
  'bg-swatch-0',
  'bg-swatch-1',
  'bg-swatch-2',
  'bg-swatch-3',
  'bg-swatch-4',
  'bg-swatch-5',
] as const;

/** Initials from the words that start with a letter or digit ("Sales (test)" → "S"). */
function initialsOf(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((part) => /^[\p{L}\p{N}]/u.test(part));
  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : '';
  return `${first}${last}`.toUpperCase();
}

/**
 * The person's photo, or their initials on a soft swatch when there is none (or it fails
 * to load). The name is always available to assistive technology.
 */
export function Avatar({ name, swatch = 0, photoUrl, size = 'md', className }: AvatarProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const swatchClass = SWATCH_CLASSES[Math.abs(swatch) % SWATCH_CLASSES.length];
  const showPhoto = Boolean(photoUrl) && photoUrl !== failedUrl;
  return (
    <span
      role="img"
      aria-label={name}
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold text-on-accent',
        size === 'sm' && 'size-7 text-[0.6875rem]',
        size === 'md' && 'size-9 text-[0.8125rem]',
        size === 'lg' && 'size-12 text-base',
        swatchClass,
        className,
      )}
    >
      {showPhoto && photoUrl ? (
        <img
          src={photoUrl}
          alt={name}
          loading="lazy"
          decoding="async"
          onError={() => setFailedUrl(photoUrl)}
          className="size-full object-cover"
        />
      ) : (
        <span aria-hidden>{initialsOf(name)}</span>
      )}
    </span>
  );
}
