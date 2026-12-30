import type { Exercise } from './library';
import { endOf, lastSets } from './stats';
import { suggestIn, toKg, type Unit } from './units';
import { newId, type SetType, type Workout, type WExercise, type WSet } from './workout';

/** Every step here takes a workout and gives back a changed copy. */

export type Goal = { sets: number; reps: number; weight: number | null; unit: Unit };
type Context = { workouts: Workout[]; unit: Unit };

const blank = (unit: Unit): WSet => ({ id: newId(), type: 'normal', weight: null, unit, kg: null, reps: null, done: false, doneAt: null, touched: false });
const weigh = (weight: number | null, unit: Unit) => ({ weight, unit, kg: weight === null ? null : toKg(weight, unit) });
/** A copy that is only a suggestion until it is checked. */
const suggest = (s: WSet, unit: Unit = s.unit): WSet => ({ ...s, ...weigh(suggestIn(s, unit), unit), id: newId(), done: false, doneAt: null, touched: false });

const onExercise = (w: Workout, i: number, fn: (x: WExercise) => WExercise): Workout => ({ ...w, exercises: w.exercises.map((x, j) => (j === i ? fn(x) : x)) });
const onSets = (w: Workout, i: number, fn: (sets: WSet[]) => WSet[]): Workout => onExercise(w, i, (x) => ({ ...x, sets: fn(x.sets) }));

export const begin = (name: string, routine: string | null, now: number): Workout => ({
  id: newId(), name, routine, start: now, end: null, note: '', rest: null, exercises: [],
});

const firstSets = (exercise: string, goal: Goal | null, { workouts, unit }: Context): WSet[] => {
  const last = lastSets(workouts, exercise).map((s) => suggest(s, unit));
  if (!goal) return last.length ? last : [blank(unit), blank(unit), blank(unit)];
  const target = goal.weight === null ? null : weigh(suggestIn(goal, unit), unit);
  const warm = last.filter((s) => s.type === 'warmup');
  const work = last.filter((s) => s.type !== 'warmup').slice(0, goal.sets);
  while (work.length < goal.sets) work.push(work.length ? { ...work.at(-1)!, id: newId() } : { ...blank(unit), reps: goal.reps });
  return [...warm, ...work.map((s) => ({ ...s, ...target }))];
};

export const addExercise = (w: Workout, x: Pick<Exercise, 'id' | 'name' | 'hold'>, goal: Goal | null, ctx: Context, group: string | null = null): Workout => ({
  ...w,
  exercises: [
    ...w.exercises,
    { id: newId(), exercise: x.id, name: x.name, hold: x.hold, note: null, group, goal: goal && { sets: goal.sets, reps: goal.reps }, sets: firstSets(x.id, goal, ctx) },
  ],
});

/**
 * Changes a set. Suggestions below that had the same number follow along, so moving up from 135 to 140 once is
 * enough. Sets that were typed or checked stay as they are.
 */
export const editSet = (w: Workout, i: number, j: number, patch: { weight?: number | null; reps?: number | null }, unit: Unit): Workout =>
  onSets(w, i, (sets) => {
    const old = sets[j];
    if (!old) return sets;
    const warm = old.type === 'warmup';
    return sets.map((s, k) => {
      const mine = k === j;
      if (!mine && (k < j || s.touched || s.done || (s.type === 'warmup') !== warm)) return s;
      const next = { ...s, touched: s.touched || mine };
      if (patch.weight !== undefined && (mine || (s.weight === old.weight && s.unit === old.unit) || (s.weight === null && old.weight === null))) Object.assign(next, weigh(patch.weight, unit));
      if (patch.reps !== undefined && (mine || s.reps === old.reps)) next.reps = patch.reps;
      // A set without its numbers was not really done, so it needs checking again.
      if (mine && (patch.weight === null || (patch.reps !== undefined && !patch.reps))) Object.assign(next, { done: false, doneAt: null });
      return next;
    });
  });

export type Toggled = { workout: Workout } | { problem: string };

const allDone = (x: WExercise) => x.sets.every((s) => s.done);

export const toggleSet = (w: Workout, i: number, j: number, { now, rest, free }: { now: number; rest: number; free: boolean }): Toggled => {
  const x = w.exercises[i];
  const s = x?.sets[j];
  if (!x || !s) return { workout: w };
  const put = (next: Partial<WSet>) => onSets(w, i, (sets) => sets.map((q, k) => (k === j ? { ...q, ...next } : q)));
  if (s.done) return { workout: { ...put({ done: false, doneAt: null }), rest: null } };
  const needWeight = s.weight === null && !free;
  if (!s.reps || needWeight) {
    const count = x.hold ? 'seconds' : 'reps';
    return { problem: needWeight ? `Enter weight and ${count} first. Use 0 for no weight.` : `Enter ${count} first.` };
  }
  const next = put({ done: true, doneAt: now, touched: true });
  // In a superset, rest comes after the last exercise of the round.
  const midRound = x.group !== null && next.exercises.slice(i + 1).some((y) => y.group === x.group && !allDone(y));
  const over = next.exercises.every(allDone);
  return { workout: { ...next, rest: midRound || over ? null : { end: now + rest * 1000, length: rest } } };
};

export const addSet = (w: Workout, i: number, unit: Unit): Workout => onSets(w, i, (sets) => [...sets, sets.length ? suggest(sets.at(-1)!) : blank(unit)]);
export const duplicateSet = (w: Workout, i: number, j: number): Workout =>
  onSets(w, i, (sets) => sets.flatMap((s, k) => (k === j ? [s, { ...suggest(s), touched: s.touched }] : [s])));
export const removeSet = (w: Workout, i: number, j: number): Workout => onSets(w, i, (sets) => sets.filter((_, k) => k !== j));
export const setType = (w: Workout, i: number, j: number, type: SetType): Workout => onSets(w, i, (sets) => sets.map((s, k) => (k === j ? { ...s, type } : s)));
export const setNote = (w: Workout, i: number, note: string | null): Workout => onExercise(w, i, (x) => ({ ...x, note }));

type Grouped = { group: string | null };

/** Keeps supersets to neighbors, two or more at a time. */
export const tidyGroups = <T extends Grouped>(list: T[]): T[] => {
  const out: T[] = [];
  for (let i = 0; i < list.length; ) {
    const group = list[i]!.group;
    let end = i + 1;
    while (group !== null && end < list.length && list[end]!.group === group) end++;
    const id = end - i > 1 ? (out.some((x) => x.group === group) ? newId() : group) : null;
    for (; i < end; i++) out.push(list[i]!.group === id ? list[i]! : { ...list[i]!, group: id });
  }
  return out;
};

export const move = <T extends Grouped>(list: T[], i: number, by: 1 | -1): T[] => {
  const [a, b] = [list[i], list[i + by]];
  if (!a || !b) return list;
  const next = [...list];
  next[i] = b;
  next[i + by] = a;
  return tidyGroups(next);
};

/** Joins an exercise with the one after it, or splits them if they are already together. */
export const superset = <T extends Grouped>(list: T[], i: number): T[] => {
  const [a, b] = [list[i], list[i + 1]];
  if (!a || !b) return list;
  if (a.group !== null && a.group === b.group) {
    const id = newId();
    return tidyGroups(list.map((x, k) => (k > i && x.group === a.group ? { ...x, group: id } : x)));
  }
  const id = a.group ?? b.group ?? newId();
  return tidyGroups(list.map((x, k) => (k === i || k === i + 1 || (b.group !== null && x.group === b.group) ? { ...x, group: id } : x)));
};

const withExercises = (w: Workout, exercises: WExercise[]): Workout => (exercises === w.exercises ? w : { ...w, exercises });
export const moveExercise = (w: Workout, i: number, by: 1 | -1): Workout => withExercises(w, move(w.exercises, i, by));
export const toggleSuperset = (w: Workout, i: number): Workout => withExercises(w, superset(w.exercises, i));
export const removeExercise = (w: Workout, i: number): Workout => withExercises(w, tidyGroups(w.exercises.filter((_, k) => k !== i)));

/** What finishing now would leave out. */
export const unchecked = (w: Workout): { name: string; sets: number }[] =>
  w.exercises.map((x) => ({ name: x.name, sets: x.sets.filter((s) => !s.done).length })).filter((x) => x.sets > 0);

/** The workout as it goes into history, or null when nothing was checked. */
export const finish = (w: Workout, now: number): Workout | null => {
  const exercises = tidyGroups(w.exercises.map((x) => ({ ...x, sets: x.sets.filter((s) => s.done) })).filter((x) => x.sets.length));
  return exercises.length ? { ...w, exercises, rest: null, end: endOf(w, now) } : null;
};

/** A past workout after it was changed, ready to save. Anything without its numbers is pointed out, never left out. */
export const settle = (w: Workout, isFree: (x: WExercise) => boolean): Toggled => {
  if (!w.exercises.length) return { problem: 'Add an exercise first. To remove the workout, go back and delete it.' };
  for (const x of w.exercises) {
    if (!x.sets.length) return { problem: `Add a set to ${x.name}, or remove it.` };
    if (x.sets.some((s) => !s.reps || (s.weight === null && !isFree(x)))) return { problem: `A set of ${x.name} is missing a number. Fill it in or remove it.` };
  }
  return { workout: { ...w, exercises: w.exercises.map((x) => ({ ...x, sets: x.sets.map((s) => ({ ...s, done: true, touched: true })) })) } };
};

/** Undoes removing a set. */
export const putBackSet = (w: Workout, exerciseId: string, j: number, s: WSet): Workout => {
  const i = w.exercises.findIndex((x) => x.id === exerciseId);
  if (i < 0 || w.exercises[i]!.sets.some((q) => q.id === s.id)) return w;
  return onSets(w, i, (sets) => [...sets.slice(0, j), s, ...sets.slice(j)]);
};

/** Undoes removing the exercise at `i`, using the workout from before. */
export const putBackExercise = (w: Workout, before: Workout, i: number): Workout => {
  const x = before.exercises[i];
  if (!x || w.id !== before.id || w.exercises.some((y) => y.id === x.id)) return w;
  // Its old superset partners get their group back too, since a group of one is dropped.
  const partner = new Set(x.group === null ? [] : before.exercises.filter((y) => y.group === x.group).map((y) => y.id));
  const list = [...w.exercises.slice(0, i), x, ...w.exercises.slice(i)];
  return { ...w, exercises: tidyGroups(list.map((y) => (partner.has(y.id) ? { ...y, group: x.group } : y))) };
};

export const addRest = (w: Workout, seconds: number, now: number): Workout => {
  if (!w.rest) return w;
  const end = w.rest.end + seconds * 1000;
  return { ...w, rest: end <= now ? null : { end, length: Math.max(w.rest.length, Math.round((end - now) / 1000)) } };
};
