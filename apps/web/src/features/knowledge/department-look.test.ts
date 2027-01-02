import { KNOWLEDGE_DEPARTMENTS, KNOWLEDGE_FILE_TYPES, KNOWLEDGE_SCREENS } from '@oneohm/domain';
import { describe, expect, it } from 'vitest';
import { NAVIGATION } from '@/features/shell/navigation';
import knowledge from '../../../messages/en-IN/knowledge.json';
import { DEPARTMENT_LOOK, fileBadge } from './department-look';

describe('fileBadge', () => {
  it('has a short word for every type people can upload', () => {
    const labels = KNOWLEDGE_FILE_TYPES.map((type) => [type, fileBadge(type).label]);
    expect(Object.fromEntries(labels)).toMatchObject({
      'application/pdf': 'PDF',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'DOC',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'XLS',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'PPT',
      'image/png': 'IMG',
      'video/mp4': 'VIDEO',
    });
    expect(labels.filter(([, label]) => label === 'FILE')).toEqual([]);
  });

  it('still shows something for a type it does not know', () => {
    expect(fileBadge('application/x-new').label).toBe('FILE');
  });
});

describe('the lists of the Knowledge Centre', () => {
  it('has a look and words for every department', () => {
    for (const key of KNOWLEDGE_DEPARTMENTS) {
      expect(DEPARTMENT_LOOK[key].icon).toBeDefined();
      expect(knowledge.knowledge.departments[key].name).not.toBe('');
    }
  });

  it('names only screens that are in the menu', () => {
    const menu = NAVIGATION.flatMap((group) => group.items.map((item) => item.key));
    expect(KNOWLEDGE_SCREENS.filter((screen) => !menu.includes(screen))).toEqual([]);
  });
});
