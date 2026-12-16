'use client';

import { TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';

/** What looks unusual, above Save: the person corrects it, or saves anyway. */
export function SaveWarnings({ messages }: { readonly messages: readonly string[] }) {
  const t = useTranslations('states');
  const box = useRef<HTMLDivElement>(null);
  const text = messages.join('\n');
  useEffect(() => {
    if (text) box.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }, [text]);
  if (messages.length === 0) return null;
  return (
    <div
      ref={box}
      role="alert"
      className="flex items-start gap-2 rounded-md bg-at-risk-tint px-3 py-2.5 type-body-sm text-at-risk"
    >
      <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
      <div className="flex flex-col gap-1">
        <p className="font-medium">{t('checkFirst')}</p>
        <ul className="flex list-disc flex-col gap-1 pl-4">
          {messages.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
