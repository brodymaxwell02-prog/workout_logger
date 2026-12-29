import type { Unit } from './units';

export const SET_TYPES = ['normal', 'warmup', 'drop', 'failure', 'amrap'] as const;
export type SetType = (typeof SET_TYPES)[number];

export type WSet = {
  id: string;
  type: SetType;
  /** The weight as typed, in `unit`. Null when there is none, such as a pull-up. */
  weight: number | null;
  unit: Unit;
  kg: number | null;
  /** Reps, or seconds for an exercise you hold. */
  reps: number | null;
  done: boolean;
  doneAt: number | null;
  /** False while the numbers are only a suggestion from last time. */
  touched: boolean;
};

export type WExercise = {
  id: string;
  /** Its id in the library. `name` is a copy, so renaming or removing it never changes history. */
  exercise: string;
  name: string;
  hold: boolean;
  note: string | null;
  /** Exercises next to each other with the same group are a superset. */
  group: string | null;
  goal: { sets: number; reps: number } | null;
  sets: WSet[];
};

export type Workout = {
  id: string;
  name: string;
  routine: string | null;
  start: number;
  /** Null while it is still going. */
  end: number | null;
  note: string;
  rest: { end: number; length: number } | null;
  exercises: WExercise[];
};

export const LIMITS = { weight: 2000, reps: 9999, name: 60, note: 400 };

let count = 0;
export const newId = (): string => `${Date.now().toString(36)}-${(count++).toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
