import { toKg, type Unit } from '@/domain/units';
import type { Workout, WExercise, WSet } from '@/domain/workout';

let n = 0;
const id = () => `t${n++}`;
export const DAY = 864e5;
/** Tuesday, December 29, 2026 at noon. */
export const NOON = new Date(2026, 11, 29, 12).getTime();

export const set = (weight: number | null, reps: number | null, more: Partial<WSet> = {}): WSet => {
  const unit: Unit = more.unit ?? 'lb';
  return { id: id(), type: 'normal', weight, unit, kg: weight === null ? null : toKg(weight, unit), reps, done: true, doneAt: NOON, touched: true, ...more };
};
export const ex = (exercise: string, sets: WSet[], more: Partial<WExercise> = {}): WExercise => ({
  id: id(), exercise, name: exercise, hold: false, note: null, group: null, goal: null, sets, ...more,
});
export const workout = (exercises: WExercise[], more: Partial<Workout> = {}): Workout => ({
  id: id(), name: 'Workout', routine: null, start: NOON, end: NOON + 36e5, note: '', rest: null, exercises, ...more,
});
