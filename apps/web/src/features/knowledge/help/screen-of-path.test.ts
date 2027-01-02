import { KNOWLEDGE_SCREENS } from '@oneohm/domain';
import { describe, expect, it } from 'vitest';
import { NAVIGATION } from '@/features/shell/navigation';
import { screenOfPath } from './screen-of-path';

describe('the screen a page belongs to', () => {
  it.each([
    ['/quotations/new', 'quotations'],
    ['/command-center/tasks', 'commandCenter'],
    ['/live', 'live'],
    ['/leads/123', 'leads'],
    ['/today', 'today'],
  ])('%s is %s', (path, screen) => {
    expect(screenOfPath(path)).toBe(screen);
  });

  it.each(['/knowledge', '/knowledge/sales', '/', '/leadsboard', '/nothing'])(
    '%s has no help of its own',
    (path) => {
      expect(screenOfPath(path)).toBeNull();
    },
  );

  it('knows every screen a guide can be written for', () => {
    const hrefs = new Map(
      NAVIGATION.flatMap((group) => group.items).map((item) => [item.key, item.href]),
    );
    for (const screen of KNOWLEDGE_SCREENS)
      expect(screenOfPath(hrefs.get(screen) ?? '')).toBe(screen);
  });
});
