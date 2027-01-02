import { KNOWLEDGE_SCREENS, type KnowledgeScreen } from '@oneohm/domain';
import { NAVIGATION } from '@/features/shell/navigation';

const isScreen = (key: string): key is KnowledgeScreen =>
  (KNOWLEDGE_SCREENS as readonly string[]).includes(key);

/** The menu entry a page belongs to; null for the Knowledge Centre itself. */
export function screenOfPath(pathname: string): KnowledgeScreen | null {
  for (const { key, href } of NAVIGATION.flatMap((group) => group.items))
    if (isScreen(key) && (pathname === href || pathname.startsWith(`${href}/`))) return key;
  return null;
}
