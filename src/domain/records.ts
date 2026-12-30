import { FOOD_LIMITS, type Food, type Macros, type OwnFood } from './foods';
import type { OwnExercise } from './library';
import { SLOTS, type Meal, type SavedMeal } from './meals';
import type { RoutineExercise, SavedRoutine } from './routines';
import { readSettings, type Settings } from './settings';
import { toKg } from './units';
import { LIMITS, SET_TYPES, type Workout, type WExercise, type WSet } from './workout';

/** Every kind of thing the app saves. Add new kinds here, and a reader for each below. */
export const KINDS = ['settings', 'workout', 'active', 'routine', 'exercise', 'photo', 'meal', 'food', 'savedmeal'] as const;
export type Kind = (typeof KINDS)[number];

/** The id of the person's own photo. The other photos have the id of their exercise. */
export const ME = 'me';

/** One saved record. `data` must be plain JSON. */
export type Rec = { kind: Kind; id: string; updatedAt: number; data: unknown };

type Data = { settings: Settings; workout: Workout; active: Workout; routine: SavedRoutine; exercise: OwnExercise; photo: string; meal: Meal; food: OwnFood; savedmeal: SavedMeal };

/** Stops reading as soon as anything is not what it should be. */
class Bad extends Error {}
type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Bad();
  return v as Obj;
};
const str = (v: unknown, max = 5000): string => {
  if (typeof v !== 'string' || v.length > max) throw new Bad();
  return v;
};
const id = (v: unknown): string => {
  if (str(v, 200) === '') throw new Bad();
  return v as string;
};
const num = (v: unknown, max = Number.MAX_SAFE_INTEGER): number => {
  if (typeof v !== 'number' || !(v >= 0 && v <= max)) throw new Bad();
  return v;
};
const bool = (v: unknown): boolean => {
  if (typeof v !== 'boolean') throw new Bad();
  return v;
};
const maybe = <T>(v: unknown, read: (v: unknown) => T): T | null => (v === null || v === undefined ? null : read(v));
const list = <T>(v: unknown, read: (v: unknown) => T): T[] => {
  if (!Array.isArray(v)) throw new Bad();
  return v.map(read);
};
const one = <T extends string>(v: unknown, options: readonly T[]): T => {
  if (!options.includes(v as T)) throw new Bad();
  return v as T;
};
const unit = (v: unknown) => one(v, ['lb', 'kg'] as const);

const readSet = (v: unknown): WSet => {
  const s = obj(v);
  const weight = maybe(s.weight, (w) => num(w, LIMITS.weight * 3));
  const u = unit(s.unit);
  return {
    id: id(s.id), type: one(s.type, SET_TYPES), weight, unit: u, kg: weight === null ? null : toKg(weight, u),
    reps: maybe(s.reps, (r) => num(r, LIMITS.reps)), done: bool(s.done), doneAt: maybe(s.doneAt, num), touched: bool(s.touched),
  };
};
const readExercise = (v: unknown): WExercise => {
  const x = obj(v);
  return {
    id: id(x.id), exercise: id(x.exercise), name: str(x.name), hold: bool(x.hold), note: maybe(x.note, str), group: maybe(x.group, id),
    goal: maybe(x.goal, (g) => ({ sets: num(obj(g).sets), reps: num(obj(g).reps) })), sets: list(x.sets, readSet),
  };
};
const readWorkout = (v: unknown, done: boolean): Workout => {
  const w = obj(v);
  return {
    id: id(w.id), name: str(w.name), routine: maybe(w.routine, id), start: num(w.start), end: done ? num(w.end) : null, note: str(w.note),
    rest: done ? null : maybe(w.rest, (r) => ({ end: num(obj(r).end), length: num(obj(r).length) })), exercises: list(w.exercises, readExercise),
  };
};
const readRoutineExercise = (v: unknown): RoutineExercise => {
  const x = obj(v);
  return {
    id: id(x.id), exercise: id(x.exercise), name: str(x.name), sets: num(x.sets, 99), reps: num(x.reps, LIMITS.reps),
    weight: maybe(x.weight, (w) => num(w, LIMITS.weight * 3)), unit: unit(x.unit), group: maybe(x.group, id),
  };
};
const readRoutine = (v: unknown): SavedRoutine => {
  const r = obj(v);
  if (r.removed === true) return { id: id(r.id), removed: true };
  return { id: id(r.id), name: str(r.name), split: id(r.split), order: num(r.order), exercises: list(r.exercises, readRoutineExercise) };
};
const readOwn = (v: unknown): OwnExercise => {
  const x = obj(v);
  return { id: id(x.id), name: id(x.name), muscle: id(x.muscle), equipment: id(x.equipment), notes: str(x.notes), removed: bool(x.removed) };
};
const readPhoto = (v: unknown): string => {
  // Only a picture held inside the record. An address would let a restored file load something from elsewhere.
  if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(str(v, 3_000_000))) throw new Bad();
  return v as string;
};

const above = (v: unknown, max?: number): number => {
  if (num(v, max) === 0) throw new Bad();
  return v as number;
};
const readMacros = (v: unknown): Macros => {
  const m = list(v, (x) => num(x, 1e6));
  if (m.length !== 4) throw new Bad();
  return m as Macros;
};
const readFood = (v: unknown): Food => {
  const f = obj(v);
  const units = list(f.units, (u): [string, number] => {
    const [label, grams] = list(u, (x) => x);
    return [id(label), above(grams, 1e5)];
  });
  const at = num(f.unit);
  if (!units[at]) throw new Bad();
  return { id: id(f.id), name: id(f.name), per: readMacros(f.per), units, unit: at, amount: above(f.amount, FOOD_LIMITS.amount) };
};
const readMeal = (v: unknown): Meal => {
  const m = obj(v);
  if (!/^\d{4}-\d\d-\d\d$/.test(str(m.day))) throw new Bad();
  return { day: m.day as string, slot: one(m.slot, SLOTS), foods: list(m.foods, readFood) };
};
const readOwnFood = (v: unknown): OwnFood => {
  const f = obj(v);
  return { id: id(f.id), name: id(f.name), label: readMacros(f.label), serving: maybe(f.serving, (g) => above(g, 1e5)) };
};
const readSavedMeal = (v: unknown): SavedMeal => {
  const m = obj(v);
  return { id: id(m.id), name: id(m.name), foods: list(m.foods, readFood) };
};

const READERS: { [K in Kind]: (v: unknown) => Data[K] } = {
  settings: readSettings,
  workout: (v) => readWorkout(v, true),
  active: (v) => readWorkout(v, false),
  routine: readRoutine,
  exercise: readOwn,
  photo: readPhoto,
  meal: readMeal,
  food: readOwnFood,
  savedmeal: readSavedMeal,
};

/** Checks what was saved before the app uses it. Gives null when it is damaged. */
export const readData = <K extends Kind>(kind: K, raw: unknown): Data[K] | null => {
  try {
    return READERS[kind](raw);
  } catch (e) {
    if (e instanceof Bad) return null;
    throw e;
  }
};
