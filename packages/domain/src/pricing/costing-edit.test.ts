import { describe, expect, it } from 'vitest';
import { cleanedDetail, type EditableRun, measuredRuns, runsToEdit } from './costing-edit';

const run = (kind: EditableRun['kind'], acrossM: number): EditableRun => ({
  kind,
  cable: 'c',
  routing: null,
  floor: null,
  acrossM,
  upM: 3,
  runs: 2,
});

describe('costing detail edits', () => {
  it('keeps nothing for a detail left empty', () => {
    expect(cleanedDetail({ arrayLocation: '', days: undefined })).toBeNull();
    expect(cleanedDetail({ arrayLocation: 'Terrace', days: undefined })).toEqual({
      arrayLocation: 'Terrace',
    });
  });

  it('measures only the kind of cable that was changed', () => {
    const { runs, assumed } = runsToEdit([], [run('dc', 10), run('dc', 4), run('ac', 8)]);
    expect(measuredRuns(runs, assumed)).toBeUndefined();
    const edited = runs.map((entry, at) => (at === 0 ? { ...entry, acrossM: 12 } : entry));
    expect(measuredRuns(edited, assumed)).toEqual([run('dc', 12), run('dc', 4)]);
  });

  it('shows the measured kind once, and the estimate for the others', () => {
    const { runs } = runsToEdit([run('dc', 12)], [run('dc', 10), run('ac', 8)]);
    expect(runs).toEqual([run('dc', 12), run('ac', 8)]);
  });

  it('keeps every row in its place while one of them is typed in', () => {
    const used = [run('dc', 20), run('ac', 15), run('earth', 5)];
    const { runs, assumed } = runsToEdit([], used);
    const typed = runs.map((entry) => (entry.kind === 'ac' ? { ...entry, acrossM: 3 } : entry));
    const after = runsToEdit(measuredRuns(typed, assumed) ?? [], used).runs;
    expect(after.map((entry) => [entry.kind, entry.acrossM])).toEqual([
      ['dc', 20],
      ['ac', 3],
      ['earth', 5],
    ]);
  });
});
