'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { useCan } from '@/providers/current-user';

/**
 * A link to a project for people who may open projects; plain text for everyone else
 * (sales, QA F37), so no card leads to "Not part of your role".
 */
export function ProjectLink({
  href,
  className,
  plainClassName,
  children,
}: {
  readonly href: string;
  readonly className?: string;
  /** The text's look when it is not a link; the link's look without its hover by default. */
  readonly plainClassName?: string;
  readonly children: ReactNode;
}) {
  const canOpen = useCan('projects.view_all');
  if (canOpen)
    return (
      <Link href={href} className={className}>
        {children}
      </Link>
    );
  return <span className={plainClassName ?? className}>{children}</span>;
}

/** Whether this person may open a project page. */
export function useCanOpenProject(): boolean {
  return useCan('projects.view_all');
}
