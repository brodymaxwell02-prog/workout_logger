import type { Settings } from './settings';
import { weekOf } from './week';
import type { Workout, WSet } from './workout';

/** A finished set that is not a warm-up. */
export const counted = (s: WSet) => s.done && s.type !== 'warmup';

/** Finished sets that are not warm-ups. */
export const countedSets = (w: Workout): number => w.exercises.reduce((n, x) => n + x.sets.filter(counted).length, 0);

/** Weight times reps. Sets without weight, and holds, add nothing here. */
export const volumeKg = (w: Workout): number =>
  w.exercises.reduce(
    (sum, x) => sum + (x.hold ? 0 : x.sets.filter(counted).reduce((n, s) => n + (s.kg ?? 0) * (s.reps ?? 0), 0)),
    0,
  );

export const minutes = (w: Workout): number => Math.max(1, Math.round(((w.end ?? w.start) - w.start) / 60_000));

const FORGOTTEN = 60 * 60_000;

/** When a workout ended. One left running by mistake ends at its last set, not hours later. */
export const endOf = (w: Workout, now: number): number => {
  const last = Math.max(0, ...w.exercises.flatMap((x) => x.sets.map((s) => s.doneAt ?? 0)));
  return last && now - last > FORGOTTEN ? last : Math.max(now, w.start);
};

const weekKey = (time: number, start: Settings['weekStart']) => weekOf(new Date(time), start)[0]!.getTime();

/** Weeks in a row with a workout. This week only counts once it has one, and never breaks the streak. */
export const streak = (workouts: Workout[], now: number, start: Settings['weekStart']): number => {
  const weeks = new Set(workouts.map((w) => weekKey(w.start, start)));
  const back = (key: number) => {
    const d = new Date(key);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() - 7).getTime();
  };
  let week = weekKey(now, start);
  if (!weeks.has(week)) week = back(week);
  let n = 0;
  for (; weeks.has(week); week = back(week)) n++;
  return n;
};

/** The sets from the most recent workout that had this exercise. */
export const lastSets = (workouts: Workout[], exercise: string): WSet[] => {
  let best: Workout | undefined;
  for (const w of workouts) if ((!best || w.start > best.start) && w.exercises.some((x) => x.exercise === exercise)) best = w;
  return best?.exercises.find((x) => x.exercise === exercise)?.sets ?? [];
};

/** What was done last time for the set at `i`: warm-ups match warm-ups, and working sets match working sets. */
export const previousFor = (last: WSet[], sets: WSet[], i: number): WSet | undefined => {
  const warm = sets[i]?.type === 'warmup';
  const same = (s: WSet) => (s.type === 'warmup') === warm;
  return last.filter(same)[sets.slice(0, i).filter(same).length];
};

export const thisWeek = (workouts: Workout[], now: number, start: Settings['weekStart']): Workout[] =>
  workouts.filter((w) => weekKey(w.start, start) === weekKey(now, start));
