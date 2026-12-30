import { e1rm } from './bests';
import { midnight } from './days';
import { groupOf, type Library } from './library';
import type { Settings } from './settings';
import { counted } from './stats';
import { weekOf } from './week';
import type { Workout } from './workout';

export const RANGES = [['7', '7 days'], ['30', '30 days'], ['90', '90 days'], ['180', '6 months'], ['365', '1 year'], ['all', 'All time']] as const;
export type Range = (typeof RANGES)[number][0];

/** When a range begins. Today is one of its days. */
export const since = (range: Range, now: number): number => (range === 'all' ? 0 : midnight(now, 1 - Number(range)));

export type Measure = 'e1rm' | 'weight' | 'reps' | 'volume' | 'time';
export type Point = { at: number; value: number };

const doneSets = (w: Workout, exercise: string) =>
  w.exercises.filter((x) => x.exercise === exercise).flatMap((x) => x.sets.filter(counted).map((s) => ({ kg: s.kg ?? 0, reps: s.reps ?? 0, hold: x.hold })));

const MEASURE: Record<Measure, (sets: ReturnType<typeof doneSets>) => number> = {
  e1rm: (sets) => Math.max(0, ...sets.map((s) => (s.hold ? 0 : (e1rm(s.kg, s.reps) ?? 0)))),
  weight: (sets) => Math.max(0, ...sets.map((s) => (s.hold ? 0 : s.kg))),
  reps: (sets) => Math.max(0, ...sets.map((s) => (s.hold ? 0 : s.reps))),
  volume: (sets) => sets.reduce((n, s) => n + (s.hold ? 0 : s.kg * s.reps), 0),
  time: (sets) => Math.max(0, ...sets.map((s) => (s.hold ? s.reps : 0))),
};

/** One exercise over time, oldest first. Workouts where the number does not apply are left out. */
export const points = (workouts: Workout[], exercise: string, measure: Measure, from: number): Point[] =>
  workouts
    .filter((w) => w.start >= from)
    .map((w) => ({ at: w.start, value: MEASURE[measure](doneSets(w, exercise)) }))
    .filter((p) => p.value > 0)
    .sort((a, b) => a.at - b.at);

/** What can be charted for an exercise, from what was logged. */
export const measuresOf = (workouts: Workout[], exercise: string): Measure[] =>
  (['e1rm', 'weight', 'reps', 'volume', 'time'] as const).filter((m) => workouts.some((w) => MEASURE[m](doneSets(w, exercise)) > 0));

export type Bucket = { from: number; to: number; value: number };
export type Every = 'day' | 'week' | 'month' | 'year';

const first = (workouts: Workout[], range: Range, now: number) =>
  range === 'all' ? midnight(workouts.reduce((n, w) => Math.min(n, w.start), now)) : since(range, now);

/** How a range is split up, so there are never too many bars. */
export const every = (workouts: Workout[], range: Range, now: number): Every => {
  const days = (now - first(workouts, range, now)) / 864e5;
  return days < 14 ? 'day' : days < 190 ? 'week' : days < 3 * 366 ? 'month' : 'year';
};

/** Adds up `value` for each day, week, month or year in the range, oldest first and with no gaps. */
export const buckets = (workouts: Workout[], range: Range, now: number, start: Settings['weekStart'], value: (w: Workout) => number): Bucket[] => {
  const from = first(workouts, range, now);
  const size = every(workouts, range, now);
  const next = (t: number) => {
    const d = new Date(t);
    if (size === 'day') return midnight(t, 1);
    if (size === 'week') return midnight(weekOf(d, start)[6]!.getTime(), 1);
    return size === 'month' ? new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime() : new Date(d.getFullYear() + 1, 0, 1).getTime();
  };
  const out: Bucket[] = [];
  for (let t = from; t <= now; t = next(t)) out.push({ from: t, to: next(t), value: 0 });
  for (const w of workouts) {
    const b = out.find((x) => w.start >= x.from && w.start < x.to);
    if (b) b.value += value(w);
  }
  return out;
};

export type Share = { name: string; sets: number; kg: number };

/** Sets and weight by exercise, or by muscle with half credit for the muscles that help. Biggest first. */
export const breakdown = (workouts: Workout[], library: Library, by: 'muscle' | 'exercise'): Share[] => {
  const all = new Map<string, Share>();
  for (const w of workouts)
    for (const x of w.exercises) {
      const sets = x.sets.filter(counted);
      if (!sets.length) continue;
      const kg = x.hold ? 0 : sets.reduce((n, s) => n + (s.kg ?? 0) * (s.reps ?? 0), 0);
      const known = library.get(x.exercise, x.name);
      const give = (key: string, name: string, part: number) => {
        const old = all.get(key) ?? { name, sets: 0, kg: 0 };
        all.set(key, { name: old.name, sets: old.sets + sets.length * part, kg: old.kg + kg * part });
      };
      if (by === 'exercise') give(x.exercise, known.name, 1);
      else {
        give(known.group, known.group, 1);
        for (const g of new Set(known.also.map(groupOf))) if (g !== known.group) give(g, g, 0.5);
      }
    }
  return [...all.values()].sort((a, b) => b.sets - a.sets || b.kg - a.kg);
};

/** Every exercise that was ever logged, most often first. */
export const logged = (workouts: Workout[]): { id: string; name: string; times: number }[] => {
  const all = new Map<string, { id: string; name: string; times: number }>();
  for (const w of workouts)
    for (const [id, name] of new Map(w.exercises.filter((x) => x.sets.some(counted)).map((x) => [x.exercise, x.name]))) {
      const old = all.get(id);
      all.set(id, { id, name: old?.name ?? name, times: (old?.times ?? 0) + 1 });
    }
  return [...all.values()].sort((a, b) => b.times - a.times);
};

/** Three or four round numbers for the side of a chart, reaching past the lowest and highest value. */
export const ticks = (min: number, max: number, fromZero: boolean, whole = false): number[] => {
  const low = fromZero ? 0 : min;
  const rough = (max - low || max * 0.1 || 3) / 3;
  const size = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(whole ? 1 : 0, [1, 2, 2.5, 5, 10].map((n) => n * size).find((n) => n >= rough * 0.999)!);
  let from = Math.floor(low / step);
  let to = Math.ceil(max / step);
  if (to === from) to++;
  if (!fromZero && from > 0 && to - from < 2) from--;
  return Array.from({ length: to - from + 1 }, (_, i) => Number(((from + i) * step).toPrecision(12)));
};
