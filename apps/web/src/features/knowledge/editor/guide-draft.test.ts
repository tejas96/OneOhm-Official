import type { GuideDetail } from '@oneohm/api-contracts';
import { describe, expect, it } from 'vitest';
import {
  blankStep,
  bodyOf,
  draftOf,
  emptyDraft,
  type GuideDraft,
  moveStep,
  readyList,
} from './guide-draft';

const ready = (): GuideDraft => ({
  ...emptyDraft(),
  title: 'Create a lead',
  department: 'sales',
  summary: 'Add a new customer.',
  steps: [blankStep('Open Leads'), blankStep('Press New lead'), blankStep('Save')],
});

describe('the steps of a draft', () => {
  it('starts with two blank steps, each with its own id', () => {
    const { steps } = emptyDraft();
    expect(steps).toHaveLength(2);
    expect(new Set(steps.map((step) => step.id)).size).toBe(2);
  });

  it('keeps the id and the words of a step that moves', () => {
    const draft = ready();
    const [a, b, c] = draft.steps;
    expect(moveStep(draft, 0, 2).steps).toEqual([b, c, a]);
    expect(moveStep(draft, 2, 0).steps).toEqual([c, a, b]);
  });

  it('stays as it is when a step cannot move there', () => {
    const draft = ready();
    expect(moveStep(draft, 0, -1)).toBe(draft);
    expect(moveStep(draft, 2, 3)).toBe(draft);
    expect(moveStep(draft, 1, 1)).toBe(draft);
  });
});

describe('what is sent', () => {
  it('leaves out blank lines and empty notes', () => {
    const draft = ready();
    const [first, ...rest] = draft.steps;
    if (!first) throw new Error('no step');
    const body = bodyOf({
      ...draft,
      beforeStart: [
        { id: '1', text: ' The mobile number ' },
        { id: '2', text: '  ' },
      ],
      steps: [{ ...first, tip: ' ', warning: 'Look twice' }, ...rest],
    });
    expect(body.beforeStart).toEqual(['The mobile number']);
    expect(body.steps[0]).toMatchObject({ tip: null, warning: 'Look twice' });
  });

  it('sends no roles when everyone may see it, whatever was ticked before', () => {
    expect(bodyOf({ ...ready(), audience: 'everyone', roleKeys: ['sales'] }).roleKeys).toEqual([]);
    expect(bodyOf({ ...ready(), audience: 'roles', roleKeys: ['sales'] }).roleKeys).toEqual([
      'sales',
    ]);
  });

  it('gives back what a saved guide holds', () => {
    const file = { id: 'f1', name: 'a.pdf' } as GuideDetail['files'][number];
    const video = { id: 'v1', name: 'a.mp4' } as GuideDetail['files'][number];
    const sent = bodyOf(ready());
    const draft = draftOf({
      ...sent,
      roleKeys: ['sales'],
      beforeStart: ['A bill'],
      video,
      files: [file],
    } as unknown as GuideDetail);
    expect(draft.audience).toBe('roles');
    expect(bodyOf(draft)).toEqual({
      ...sent,
      roleKeys: ['sales'],
      beforeStart: ['A bill'],
      videoFileId: 'v1',
      fileIds: ['f1'],
    });
  });
});

describe('"Ready to publish?"', () => {
  const state = (draft: GuideDraft, uploading = false) =>
    Object.fromEntries(readyList(draft, uploading).map((item) => [item.key, item.ok]));

  it('is ready with the basics and two named steps', () => {
    expect(state(ready())).toEqual({ basics: true, steps: true, uploads: true });
  });

  it('is not ready while a file uploads', () => {
    expect(state(ready(), true).uploads).toBe(false);
  });

  it('names what is missing', () => {
    expect(state(emptyDraft())).toEqual({ basics: false, steps: false, uploads: true });
    expect(state({ ...ready(), steps: [blankStep('One'), blankStep()] }).steps).toBe(false);
  });

  it('wants a role when only some roles may see it', () => {
    expect(state({ ...ready(), audience: 'roles' }).audience).toBe(false);
    expect(state({ ...ready(), audience: 'roles', roleKeys: ['sales'] }).audience).toBe(true);
  });
});
