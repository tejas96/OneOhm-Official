'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';

/** The file open in the preview, kept in `?file=` so a link can open it. */
export function useFileParam(): readonly [string | null, (id: string | null) => void] {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const set = (id: string | null) => {
    const search = new URLSearchParams(params);
    if (id) search.set('file', id);
    else search.delete('file');
    router.replace(`${pathname}${search.size ? `?${search.toString()}` : ''}`, { scroll: false });
  };
  return [params.get('file'), set];
}
