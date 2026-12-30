import { counted, minutes, volumeKg } from './stats';
import type { Workout, WExercise, WSet } from './workout';

/**
 * Records are never saved. They are worked out from the workouts, so changing or deleting an old one always
 * corrects them.
 */
export type BestKind = 'weight' | 'e1rm' | 'reps' | 'time' | 'volume';
/** `value` is kilograms, reps or seconds, depending on the kind. Volume has no single set. */
export type Best = { kind: BestKind; value: number; set: WSet | null; at: number; workout: string };
export type WholeBest = { kind: 'longest' | 'total'; value: number; at: number; workout: string };
export type Hit = { exercise: string; name: string; hold: boolean; best: Best } | { exercise: null; best: WholeBest };
export type Insights = {
  /** The records each workout set, by its id. */
  hits: Map<string, Hit[]>;
  /** Today's bests, by exercise. `reps` here is for sets without weight. */
  bests: Map<string, Partial<Record<BestKind, Best>>>;
  longest: WholeBest | null;
  total: WholeBest | null;
};

/** Above this many reps the estimate is no longer reliable. */
const E1RM_REPS = 12;
/** Kilograms to two places, so the same weight typed in lb and in kg is a tie. */
const near = (kg: number) => Math.round(kg * 100) / 100;

/** Epley's estimate of the most that could be lifted once. */
export const e1rm = (kg: number, reps: number): number | null =>
  !(kg > 0) || !(reps >= 1) || reps > E1RM_REPS ? null : reps === 1 ? kg : kg * (1 + reps / 30);

/** On an assisted machine more weight is more help, so heavier is not better. */
const helped = (name: string) => /\bassisted\b/i.test(name);

/** The best of one exercise so far. `reps` holds the most reps at each weight, and 0 is no weight. */
type Past = { best: Partial<Record<BestKind, Best>>; reps: Map<number, number> };

const setsOf = (w: Workout, exercise: string): { sets: WSet[]; x: WExercise } | null => {
  const same = w.exercises.filter((x) => x.exercise === exercise);
  return same[0] ? { sets: same.flatMap((x) => x.sets.filter(counted)), x: same[0] } : null;
};

/** The best of these sets for each kind that makes sense for them. */
const bestOf = (sets: WSet[], x: Pick<WExercise, 'name' | 'hold'>, from: { at: number; workout: string }): Partial<Record<BestKind, Best>> => {
  const best: Partial<Record<BestKind, Best>> = {};
  const offer = (kind: BestKind, value: number | null, set: WSet | null) => {
    if (value && value > (best[kind]?.value ?? 0)) best[kind] = { kind, value, set, ...from };
  };
  let volume = 0;
  for (const s of sets) {
    const reps = s.reps ?? 0;
    if (x.hold) offer('time', reps, s);
    else if (!s.kg) offer('reps', reps, s);
    else if (!helped(x.name)) {
      if (reps) offer('weight', near(s.kg), s);
      const max = e1rm(s.kg, reps);
      offer('e1rm', max && near(max), s);
      volume += s.kg * reps;
    }
  }
  offer('volume', near(volume), null);
  return best;
};

/** The heaviest set here with more reps than ever at its weight. Only weights lifted before count, and only if nothing heavier had as many. */
const repRecord = (sets: WSet[], x: Pick<WExercise, 'name' | 'hold'>, past: Past['reps'], from: { at: number; workout: string }): Best | null => {
  if (x.hold || helped(x.name)) return null;
  let top: WSet | null = null;
  for (const s of sets) {
    const kg = near(s.kg ?? 0);
    if (!kg || !past.has(kg) || kg < near(top?.kg ?? 0) || (kg === near(top?.kg ?? 0) && (s.reps ?? 0) <= (top!.reps ?? 0))) continue;
    if ([...past].every(([w, reps]) => w < kg || reps < (s.reps ?? 0))) top = s;
  }
  return top && { kind: 'reps', value: top.reps!, set: top, ...from };
};

const beats = (now: Best | undefined, old: Best | undefined): now is Best => !!now && !!old && now.value > old.value;
const remember = (past: Past, best: Past['best'], sets: WSet[]) => {
  for (const b of Object.values(best)) if (b.value > (past.best[b.kind]?.value ?? 0)) past.best[b.kind] = b;
  for (const s of sets) {
    const kg = near(s.kg ?? 0);
    if (s.reps && s.reps > (past.reps.get(kg) ?? 0)) past.reps.set(kg, s.reps);
  }
};

const ORDER: BestKind[] = ['weight', 'e1rm', 'reps', 'time', 'volume'];
const recordsIn = (sets: WSet[], x: WExercise, past: Past, best: Past['best'], from: { at: number; workout: string }): Best[] => {
  const reps = repRecord(sets, x, past.reps, from);
  return ORDER.flatMap((kind) => {
    const b = best[kind];
    if (beats(b, past.best[kind])) return [b];
    return kind === 'reps' && reps ? [reps] : [];
  });
};

const work = (workouts: Workout[]): Insights & { past: Map<string, Past> } => {
  const past = new Map<string, Past>();
  const hits = new Map<string, Hit[]>();
  let longest: WholeBest | null = null;
  let total: WholeBest | null = null;
  for (const w of [...workouts].sort((a, b) => a.start - b.start)) {
    const from = { at: w.start, workout: w.id };
    const found: Hit[] = [];
    for (const exercise of new Set(w.exercises.map((x) => x.exercise))) {
      const { sets, x } = setsOf(w, exercise)!;
      const best = bestOf(sets, x, from);
      const p = past.get(exercise) ?? { best: {}, reps: new Map() };
      found.push(...recordsIn(sets, x, p, best, from).map((b) => ({ exercise, name: x.name, hold: x.hold, best: b })));
      remember(p, best, sets);
      past.set(exercise, p);
    }
    const long: WholeBest = { kind: 'longest', value: minutes(w), ...from };
    if (long.value > (longest?.value ?? 0)) {
      if (longest) found.push({ exercise: null, best: long });
      longest = long;
    }
    const all: WholeBest = { kind: 'total', value: near(volumeKg(w)), ...from };
    if (all.value > (total?.value ?? 0)) {
      if (total) found.push({ exercise: null, best: all });
      total = all;
    }
    if (found.length) hits.set(w.id, found);
  }
  return { hits, bests: new Map([...past].map(([id, p]) => [id, p.best])), longest, total, past };
};

// Several parts of a screen ask about the same workouts, so the last answer is kept until they change.
const kept = new WeakMap<Workout[], ReturnType<typeof work>>();
const look = (workouts: Workout[]) => {
  const old = kept.get(workouts);
  if (old) return old;
  const made = work(workouts);
  kept.set(workouts, made);
  return made;
};
export const insights = (workouts: Workout[]): Insights => look(workouts);

/** The record a set just checked in the workout going on, if it is one. Later sets have to beat it too. */
export const liveHit = (workouts: Workout[], active: Workout, i: number, j: number): Best | null => {
  const x = active.exercises[i];
  const s = x?.sets[j];
  const old = x && look(workouts).past.get(x.exercise);
  if (!x || !s || !old || !counted(s)) return null;
  const from = { at: active.start, workout: active.id };
  const now: Past = { best: { ...old.best }, reps: new Map(old.reps) };
  const others = setsOf(active, x.exercise)!.sets.filter((q) => q.id !== s.id);
  // The first time of a kind is a baseline for the whole workout, so only what history has can be beaten.
  const before = Object.values(bestOf(others, x, from)).filter((b) => b.kind !== 'volume' && old.best[b.kind]);
  remember(now, Object.fromEntries(before.map((b) => [b.kind, b])), others.filter((q) => old.reps.has(near(q.kg ?? 0))));
  return recordsIn([s], x, now, { ...bestOf([s], x, from), volume: undefined }, from)[0] ?? null;
};
