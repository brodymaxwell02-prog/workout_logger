import { describe, expect, it } from 'vitest';
import * as A from '@/domain/active';
import type { Workout } from '@/domain/workout';
import { DAY, ex, NOON, set, workout } from './make';

const ctx = { workouts: [workout([ex('bench', [set(45, 10, { type: 'warmup' }), set(135, 8), set(135, 7)])], { start: NOON - DAY })], unit: 'lb' as const, now: NOON };
const entry = (id: string, more = {}) => ({ id, name: id, hold: false, free: false, ...more });
const nums = (w: ReturnType<typeof A.begin>, i = 0) => w.exercises[i]!.sets.map((s) => [s.weight, s.reps]);
const fresh = (...ids: string[]) => ids.reduce((w, id) => A.addExercise(w, entry(id), null, ctx), A.begin('Workout', null, NOON));
const ok = (r: ReturnType<typeof A.toggleSet>) => {
  if ('problem' in r) throw new Error(r.problem);
  return r.workout;
};

describe('starting an exercise', () => {
  it('fills in last time, unchecked and untouched', () => {
    const w = fresh('bench');
    expect(nums(w)).toEqual([[45, 10], [135, 8], [135, 7]]);
    expect(w.exercises[0]!.sets.map((s) => [s.type, s.done, s.touched])).toEqual([['warmup', false, false], ['normal', false, false], ['normal', false, false]]);
  });
  it('gives three blank sets the first time', () => {
    expect(nums(fresh('new'))).toEqual([[null, null], [null, null], [null, null]]);
  });
  it('follows a routine for sets, and for reps and weight when there is no last time', () => {
    const goal = { sets: 3, reps: 5, weight: null, unit: 'lb' as const };
    const begin = (id: string, g: object) => A.addExercise(A.begin('x', 'r', NOON), entry(id), { ...goal, ...g }, ctx);
    expect(nums(begin('new', { weight: 100 }))).toEqual([[100, 5], [100, 5], [100, 5]]);
    expect(nums(begin('bench', {}))).toEqual([[45, 10], [135, 8], [135, 7], [135, 7]]);
    expect(nums(begin('bench', { sets: 1, weight: 140 }))).toEqual([[45, 10], [140, 8]]);
    expect(begin('bench', {}).exercises[0]!.goal).toEqual({ sets: 3, reps: 5 });
  });
  it('turns last time into the unit used now', () => {
    const w = A.addExercise(A.begin('x', null, NOON), entry('bench'), null, { ...ctx, unit: 'kg' });
    expect(nums(w)[1]).toEqual([61, 8]);
    expect(w.exercises[0]!.sets[1]!.unit).toBe('kg');
  });
});

describe('logging a set', () => {
  it('takes one tap to accept the grey numbers, and starts the rest', () => {
    const w = ok(A.toggleSet(fresh('bench'), 0, 0, { now: NOON, rest: 90, free: false }));
    expect(w.exercises[0]!.sets[0]).toMatchObject({ done: true, doneAt: NOON, weight: 45, reps: 10 });
    expect(w.rest).toEqual({ end: NOON + 90_000, length: 90 });
  });
  it('can be taken back', () => {
    let w = ok(A.toggleSet(fresh('bench'), 0, 0, { now: NOON, rest: 90, free: false }));
    w = ok(A.toggleSet(w, 0, 0, { now: NOON + 5, rest: 90, free: false }));
    expect(w.exercises[0]!.sets[0]).toMatchObject({ done: false, doneAt: null });
    expect(w.rest).toBeNull();
  });
  it('needs reps, and a weight unless the exercise can go without', () => {
    const at = { now: NOON, rest: 90, free: false };
    const w = fresh('new');
    expect(A.toggleSet(w, 0, 0, at)).toHaveProperty('problem');
    const reps = A.editSet(w, 0, 0, { reps: 8 }, 'lb');
    expect(A.toggleSet(reps, 0, 0, at)).toHaveProperty('problem');
    expect(A.toggleSet(reps, 0, 0, { ...at, free: true })).toHaveProperty('workout');
    expect(A.toggleSet(A.editSet(reps, 0, 0, { weight: 0 }, 'lb'), 0, 0, at)).toHaveProperty('workout');
    expect(A.toggleSet(A.editSet(reps, 0, 0, { weight: 5, reps: 0 }, 'lb'), 0, 0, at)).toHaveProperty('problem');
  });
  it('carries a change on to the sets below that matched it, and leaves the rest alone', () => {
    let w = A.editSet(fresh('bench'), 0, 1, { weight: 140 }, 'lb');
    expect(nums(w)).toEqual([[45, 10], [140, 8], [140, 7]]);
    w = A.editSet(w, 0, 2, { weight: 145 }, 'lb');
    w = A.editSet(w, 0, 1, { weight: 145 }, 'lb');
    w = A.editSet(w, 0, 1, { weight: 150 }, 'lb');
    expect(nums(w)[2]![0]).toBe(145);
    let typed = fresh('new');
    for (const v of [1, 10, 100]) typed = A.editSet(typed, 0, 0, { weight: v }, 'lb');
    expect(nums(typed).map((s) => s[0])).toEqual([100, 100, 100]);
  });
  it('is not done any more once its numbers are cleared', () => {
    const done = ok(A.toggleSet(fresh('bench'), 0, 1, { now: NOON, rest: 60, free: false }));
    const first = (w: typeof done) => w.exercises[0]!.sets[1]!;
    expect(first(A.editSet(done, 0, 1, { reps: 9 }, 'lb')).done).toBe(true);
    expect(first(A.editSet(done, 0, 1, { reps: null }, 'lb'))).toMatchObject({ done: false, doneAt: null });
    expect(first(A.editSet(done, 0, 1, { reps: 0 }, 'lb')).done).toBe(false);
    expect(first(A.editSet(done, 0, 1, { weight: null }, 'lb')).done).toBe(false);
  });
  it('does not rest in the middle of a superset, or when nothing is left', () => {
    const at = { now: NOON, rest: 60, free: false };
    let w = A.toggleSuperset(A.addExercise(fresh('bench'), entry('row'), { sets: 1, reps: 5, weight: 50, unit: 'lb' }, ctx), 0);
    w = ok(A.toggleSet(w, 0, 0, at));
    expect(w.rest).toBeNull();
    w = ok(A.toggleSet(w, 1, 0, at));
    expect(w.rest).not.toBeNull();
    w = ok(A.toggleSet({ ...w, rest: null }, 0, 1, at));
    expect(w.rest).not.toBeNull();
    w = ok(A.toggleSet(w, 0, 2, at));
    expect(w.rest).toBeNull();
  });
});

describe('changing the workout', () => {
  it('adds, copies and removes sets', () => {
    let w = A.addSet(fresh('bench'), 0, 'lb');
    expect(nums(w).at(-1)).toEqual([135, 7]);
    expect(w.exercises[0]!.sets.at(-1)).toMatchObject({ done: false, touched: false });
    w = ok(A.toggleSet(w, 0, 1, { now: NOON, rest: 60, free: false }));
    w = A.duplicateSet(w, 0, 1);
    expect(nums(w).slice(1, 3)).toEqual([[135, 8], [135, 8]]);
    expect(w.exercises[0]!.sets.map((s) => s.done)).toEqual([false, true, false, false, false]);
    expect(new Set(w.exercises[0]!.sets.map((s) => s.id)).size).toBe(5);
    expect(nums(A.removeSet(w, 0, 0))).toHaveLength(4);
    const empty = { ...w, exercises: [{ ...w.exercises[0]!, sets: [] }] };
    expect(nums(A.addSet(empty, 0, 'kg'))).toEqual([[null, null]]);
  });
  it('keeps supersets sensible when exercises move or go', () => {
    const groups = (w: { exercises: { group: string | null }[] }) => {
      const seen: (string | null)[] = [];
      return w.exercises.map((x) => (x.group === null ? 0 : (seen.includes(x.group) ? seen.indexOf(x.group) : seen.push(x.group) - 1) + 1));
    };
    let w = A.toggleSuperset(fresh('a', 'b', 'c', 'd'), 0);
    expect(groups(w)).toEqual([1, 1, 0, 0]);
    w = A.toggleSuperset(w, 1);
    expect(groups(w)).toEqual([1, 1, 1, 0]);
    expect(groups(A.toggleSuperset(w, 1))).toEqual([1, 1, 0, 0]);
    expect(groups(A.toggleSuperset(w, 0))).toEqual([0, 1, 1, 0]);
    expect(groups(A.removeExercise(A.toggleSuperset(fresh('a', 'b'), 0), 0))).toEqual([0]);
    expect(groups(A.moveExercise(w, 2, 1))).toEqual([1, 1, 0, 0]);
    expect(A.moveExercise(w, 0, -1)).toBe(w);
    expect(A.moveExercise(w, 3, 1)).toBe(w);
  });
});

describe('finishing', () => {
  it('keeps only checked sets, and drops exercises without any', () => {
    let w = fresh('bench', 'row');
    w = ok(A.toggleSet(w, 0, 1, { now: NOON + 6e5, rest: 60, free: false }));
    expect(A.unchecked(w)).toEqual([{ name: 'bench', sets: 2 }, { name: 'row', sets: 3 }]);
    const done = A.finish(w, NOON + 12e5)!;
    expect(done.exercises.map((x) => [x.name, x.sets.length])).toEqual([['bench', 1]]);
    expect(done).toMatchObject({ end: NOON + 12e5, rest: null, id: w.id });
  });
  it('refuses when nothing is checked', () => {
    expect(A.finish(fresh('bench'), NOON)).toBeNull();
  });
});

describe('taking something back', () => {
  it('puts a removed set where it was, even if others changed since', () => {
    const w = fresh('bench', 'row');
    const { id, sets } = w.exercises[0]!;
    const without = A.removeSet(w, 0, 1);
    expect(A.putBackSet(without, id, 1, sets[1]!)).toEqual(w);
    expect(A.putBackSet(w, id, 1, sets[1]!)).toBe(w);
    const moved = A.moveExercise(without, 0, 1);
    expect(A.putBackSet(moved, id, 1, sets[1]!).exercises[1]!.sets).toEqual(sets);
    expect(A.putBackSet(A.removeExercise(without, 0), id, 1, sets[1]!).exercises).toHaveLength(1);
  });
  it('puts a removed exercise back into its superset, but never into another workout', () => {
    const w = A.toggleSuperset(fresh('a', 'b', 'c'), 0);
    const x = w.exercises[1]!;
    const back = A.putBackExercise(A.removeExercise(w, 1), w, 1);
    expect(back.exercises.map((y) => y.name)).toEqual(['a', 'b', 'c']);
    expect(back.exercises[0]!.group).toBe(back.exercises[1]!.group);
    expect(back.exercises[1]!.id).toBe(x.id);
    const other = fresh('z');
    expect(A.putBackExercise(other, w, 1)).toBe(other);
    expect(A.putBackExercise(w, w, 1)).toBe(w);
  });
});

describe('the rest timer', () => {
  it('can be made longer or shorter, and ends when nothing is left of it', () => {
    const w = { ...fresh('a'), rest: { end: NOON + 60_000, length: 60 } };
    expect(A.addRest(w, 15, NOON).rest).toEqual({ end: NOON + 75_000, length: 75 });
    expect(A.addRest(w, -15, NOON).rest).toEqual({ end: NOON + 45_000, length: 60 });
    expect(A.addRest(w, -15, NOON + 50_000).rest).toBeNull();
    expect(A.addRest(fresh('a'), 15, NOON).rest).toBeNull();
  });
});

describe('correcting a past workout', () => {
  const no = () => false;
  it('counts every filled-in set as done, and keeps when it was done', () => {
    const w = workout([ex('bench', [set(135, 8), set(140, 8, { done: false, doneAt: null, touched: false })])]);
    const r = A.settle(w, no);
    const sets = 'workout' in r ? r.workout.exercises[0]!.sets : [];
    expect(sets.map((s) => [s.done, s.touched, s.doneAt])).toEqual([[true, true, NOON], [true, true, null]]);
  });
  it('points out what is missing and never drops it', () => {
    const say = (w: Workout, free = no) => { const r = A.settle(w, free); return 'problem' in r ? r.problem : null; };
    expect(say(workout([ex('bench', [set(135, 8), set(135, null)])]))).toBe('A set of bench is missing a number. Fill it in or remove it.');
    expect(say(workout([ex('bench', [set(null, 8)])]))).toBe('A set of bench is missing a number. Fill it in or remove it.');
    expect(say(workout([ex('pullup', [set(null, 8)])]), () => true)).toBeNull();
    expect(say(workout([ex('bench', [])]))).toBe('Add a set to bench, or remove it.');
    expect(say(workout([]))).toBe('Add an exercise first. To remove the workout, go back and delete it.');
  });
});
