import { LIBRARY } from './library';
import type { Unit } from './units';
import type { Workout } from './workout';

export type RoutineExercise = {
  id: string;
  exercise: string;
  name: string;
  sets: number;
  reps: number;
  weight: number | null;
  unit: Unit;
  group: string | null;
};
export type Routine = { id: string; name: string; split: string; order: number; exercises: RoutineExercise[] };
/** What is saved: a routine, or a note that a ready-made one was removed. */
export type SavedRoutine = Routine | { id: string; removed: true };

export const OWN_SPLIT = 'My routines';
export const SPLITS = [
  { name: 'Push / Pull / Legs', note: '3 or 6 days a week' },
  { name: 'Upper / Lower', note: '4 days a week' },
  { name: 'Full Body', note: '3 days a week' },
  { name: 'Bro Split', note: '5 days a week' },
  { name: OWN_SPLIT, note: '' },
];

const REPS: Record<string, number> = {
  benchpress: 8, inclinedumbbellpress: 10, cablefly: 12, overheadpress: 8, lateralraise: 15, tricepspushdown: 12, barbellrow: 8,
  latpulldown: 10, facepull: 15, dumbbellcurl: 10, backsquat: 6, romaniandeadlift: 8, gobletsquat: 12, dumbbelllunge: 10, legpress: 10,
  pullup: 8, bandpullapart: 15, deadlift: 5, hipthrust: 10, lyinglegcurl: 12, legextension: 12, calfraise: 15, cablecrunch: 15,
  hammercurl: 10, dip: 10, seatedcablerow: 10,
};

const READY: [id: string, name: string, split: number, exercises: string][] = [
  ['ppl-1', 'Push Day', 0, 'benchpress inclinedumbbellpress overheadpress cablefly tricepspushdown'],
  ['ppl-2', 'Pull Day', 0, 'barbellrow latpulldown facepull dumbbellcurl'],
  ['ppl-3', 'Leg Day', 0, 'backsquat romaniandeadlift gobletsquat dumbbelllunge'],
  ['ul-1', 'Upper A', 1, 'benchpress barbellrow overheadpress latpulldown dumbbellcurl tricepspushdown'],
  ['ul-2', 'Lower A', 1, 'backsquat romaniandeadlift lyinglegcurl calfraise cablecrunch'],
  ['ul-3', 'Upper B', 1, 'inclinedumbbellpress pullup lateralraise seatedcablerow hammercurl dip'],
  ['ul-4', 'Lower B', 1, 'deadlift legpress dumbbelllunge legextension calfraise'],
  ['fb-1', 'Full Body A', 2, 'backsquat benchpress barbellrow lateralraise cablecrunch'],
  ['fb-2', 'Full Body B', 2, 'deadlift overheadpress latpulldown dumbbelllunge dumbbellcurl'],
  ['fb-3', 'Full Body C', 2, 'legpress inclinedumbbellpress seatedcablerow hipthrust tricepspushdown'],
  ['bro-1', 'Chest Day', 3, 'benchpress inclinedumbbellpress cablefly dip'],
  ['bro-2', 'Back Day', 3, 'deadlift pullup seatedcablerow barbellrow'],
  ['bro-3', 'Shoulder Day', 3, 'overheadpress lateralraise facepull bandpullapart'],
  ['bro-4', 'Arm Day', 3, 'dumbbellcurl tricepspushdown hammercurl dip'],
  ['bro-5', 'Legs and Abs', 3, 'backsquat legpress lyinglegcurl calfraise cablecrunch'],
];

const names = new Map(LIBRARY.map((x) => [x.id, x.name]));

export const PRESETS: Routine[] = READY.map(([id, name, split, list], order) => ({
  id,
  name,
  split: SPLITS[split]!.name,
  order,
  exercises: list.split(' ').map((exercise, i) => ({
    id: `${id}-${i}`, exercise, name: names.get(exercise) ?? exercise, sets: 3, reps: REPS[exercise] ?? 10, weight: null, unit: 'lb', group: null,
  })),
}));

/** The ready-made routines with the person's own changes on top. */
export const mergeRoutines = (saved: SavedRoutine[]): Routine[] => {
  const all = new Map<string, SavedRoutine>(PRESETS.map((r) => [r.id, r]));
  for (const r of saved) all.set(r.id, r);
  return [...all.values()].filter((r): r is Routine => !('removed' in r)).sort((a, b) => a.order - b.order);
};

/** The ready-made routines of a split that the person removed. */
export const missingPresets = (routines: Routine[], split: string): Routine[] =>
  PRESETS.filter((p) => p.split === split && !routines.some((r) => r.id === p.id));

export const splitsOf = (routines: Routine[]): string[] => [...new Set([...SPLITS.map((s) => s.name), ...routines.map((r) => r.split)])];

/** The routine after the last one done in this split, going round in order. */
export const nextRoutine = (routines: Routine[], split: string, workouts: Workout[]): Routine | null => {
  const list = routines.filter((r) => r.split === split);
  let last: Workout | undefined;
  for (const w of workouts) if ((!last || w.start > last.start) && list.some((r) => r.id === w.routine)) last = w;
  return list[(list.findIndex((r) => r.id === last?.routine) + 1) % list.length] ?? null;
};
