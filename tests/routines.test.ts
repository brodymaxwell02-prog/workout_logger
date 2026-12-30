import { describe, expect, it } from 'vitest';
import { LIBRARY, makeLibrary, nameProblem, search } from '@/domain/library';
import { mergeRoutines, missingPresets, nextRoutine, PRESETS, SPLITS, splitsOf } from '@/domain/routines';
import { DAY, ex, NOON, set, workout } from './make';

describe('routines', () => {
  it('come ready-made for four splits, using real exercises', () => {
    const ids = new Set(LIBRARY.map((x) => x.id));
    for (const r of PRESETS) for (const x of r.exercises) expect(ids, `${r.name}: ${x.exercise}`).toContain(x.exercise);
    expect(SPLITS.map((s) => [s.name, PRESETS.filter((r) => r.split === s.name).length])).toEqual([
      ['Push / Pull / Legs', 3], ['Upper / Lower', 4], ['Full Body', 3], ['Bro Split', 5], ['My routines', 0],
    ]);
    expect(new Set(PRESETS.map((r) => r.id)).size).toBe(15);
  });
  it('can be changed, removed and added to', () => {
    const [push, pull] = PRESETS;
    const mine = { ...push!, id: 'r1', name: 'Mine', split: 'Arnold', order: 1e12 };
    const all = mergeRoutines([{ ...push!, name: 'Push!' }, { id: pull!.id, removed: true }, mine]);
    expect(all).toHaveLength(15);
    expect(all[0]!.name).toBe('Push!');
    expect(all.some((r) => r.id === pull!.id)).toBe(false);
    expect(all.at(-1)).toBe(mine);
    expect(splitsOf(all)).toEqual([...SPLITS.map((s) => s.name), 'Arnold']);
  });
  it('know which ready-made ones were removed', () => {
    const all = mergeRoutines([{ id: 'ppl-2', removed: true }, { id: 'ul-1', removed: true }, { ...PRESETS[0]!, split: 'Mine' }]);
    expect(missingPresets(all, 'Push / Pull / Legs').map((r) => r.name)).toEqual(['Pull Day']);
    expect(missingPresets(all, 'Mine')).toEqual([]);
  });
  it('take turns within the split being followed', () => {
    const did = (i: number, d: number) => workout([], { routine: PRESETS[i]!.id, start: NOON - d * DAY });
    const next = (w: ReturnType<typeof did>[]) => nextRoutine(PRESETS, 'Push / Pull / Legs', w)?.name;
    expect(next([])).toBe('Push Day');
    expect(next([did(0, 2)])).toBe('Pull Day');
    expect(next([did(2, 1), did(1, 3)])).toBe('Push Day');
    expect(next([did(0, 2), did(4, 1)])).toBe('Pull Day');
    expect(nextRoutine(PRESETS, 'My routines', [])).toBeNull();
  });
});

describe('library', () => {
  const lib = makeLibrary([
    { id: 'own-1', name: 'Hack Squat at Joe\'s', muscle: 'Legs', equipment: 'Machine', notes: 'Seat 4', removed: false },
    { id: 'own-2', name: 'Old One', muscle: 'Back', equipment: 'Cable', notes: '', removed: true },
  ]);
  const names = (text: string, more = {}) => search(lib, { text, ...more }).map((x) => x.name);
  it('has 970 exercises plus your own, yours first, and none you removed', () => {
    expect(LIBRARY).toHaveLength(970);
    expect(names('')).toHaveLength(971);
    expect(names('')[0]).toBe("Hack Squat at Joe's");
    expect(names('', { mine: true })).toEqual(["Hack Squat at Joe's"]);
    expect(names('old one')).not.toContain('Old One');
  });
  it('understands exact names, plurals, shorthand and equipment', () => {
    expect(names('bench press')[0]).toBe('Bench Press');
    expect(names('benchpress')[0]).toBe('Bench Press');
    expect(names('deadlifts')[0]).toBe('Deadlift');
    expect(names('flies').length).toBeGreaterThan(5);
    expect(names('presses').length).toBeGreaterThan(50);
    expect(names('ohp')[0]).toBe('Overhead Press');
    expect(names('rdl')[0]).toBe('Romanian Deadlift');
    expect(search(lib, { text: 'db curl' }).slice(0, 5).every((x) => x.equipment === 'Dumbbell')).toBe(true);
    expect(names('zzzz')).toEqual([]);
    expect(names('!!!')).toHaveLength(971);
  });
  it('filters by muscle and equipment together', () => {
    const l = search(lib, { text: '', muscle: 'Chest', equipment: 'Cable' });
    expect(l.length).toBeGreaterThan(3);
    expect(l.every((x) => x.group === 'Chest' && x.equipment === 'Cable')).toBe(true);
  });
  it('still names an exercise it does not have', () => {
    expect(lib.get('own-2', 'x').name).toBe('Old One');
    expect(lib.get('gone', 'Mystery Lift')).toMatchObject({ name: 'Mystery Lift', equipment: 'Other' });
    expect(ex('gone', [set(1, 1)]).name).toBe('gone');
  });
  it('refuses a name that is empty or already used', () => {
    expect(nameProblem(lib, '  ', null)).toBe('Enter a name.');
    expect(nameProblem(lib, 'bench  press', null)).toBe('That name is taken.');
    expect(nameProblem(lib, "Hack Squat at Joe's", null)).toBe('That name is taken.');
    expect(nameProblem(lib, "Hack Squat at Joe's", 'own-1')).toBeNull();
    expect(nameProblem(lib, 'Old One', null)).toBeNull();
    expect(nameProblem(lib, '深蹲', null)).toBeNull();
  });
});
