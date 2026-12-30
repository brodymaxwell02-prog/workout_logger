import { describe, expect, it } from 'vitest';
import { e1rm, insights, liveHit } from '@/domain/bests';
import { toKg } from '@/domain/units';
import type { WExercise, WSet, Workout } from '@/domain/workout';
import { DAY, ex, NOON, set, workout } from './make';

const day = (n: number, exercises: WExercise[], more: Partial<Workout> = {}) => workout(exercises, { start: NOON + n * DAY, end: NOON + n * DAY + 36e5, ...more });
const bench = (n: number, ...sets: WSet[]) => day(n, [ex('bench', sets)]);
/** The kinds of record each workout earned, oldest workout first. Only the exercise ones unless asked. */
const kinds = (list: Workout[], all = false) => {
  const { hits } = insights(list);
  return [...list].sort((a, b) => a.start - b.start).map((w) => (hits.get(w.id) ?? []).filter((h) => all || h.exercise).map((h) => h.best.kind).sort());
};

describe('the estimated one-rep max', () => {
  it('uses Epley, and one rep is the weight itself', () => {
    expect(e1rm(100, 1)).toBe(100);
    expect(e1rm(100, 6)).toBeCloseTo(120);
    expect(e1rm(100, 12)).toBeCloseTo(140);
  });
  it('is left out above 12 reps, or with no weight', () => {
    expect([e1rm(100, 13), e1rm(0, 5), e1rm(100, 0)]).toEqual([null, null, null]);
  });
});

describe('records', () => {
  it('start from a baseline that is not celebrated', () => {
    expect(kinds([bench(0, set(135, 8))], true)).toEqual([[]]);
    expect(kinds([bench(0, set(135, 8)), day(1, [ex('row', [set(500, 5)])])])[1]).toEqual([]);
  });
  it('do not count a tie, in either unit', () => {
    expect(kinds([bench(0, set(135, 8)), bench(1, set(135, 8))])[1]).toEqual([]);
    expect(kinds([bench(0, set(225, 5)), bench(1, set(102.058, 5, { unit: 'kg' }))])[1]).toEqual([]);
  });
  it('find the heaviest weight, the best estimate and the most volume', () => {
    expect(kinds([bench(0, set(135, 8)), bench(1, set(140, 8))])[1]).toEqual(['e1rm', 'volume', 'weight']);
    expect(kinds([bench(0, set(135, 8)), bench(1, set(185, 1))])[1]).toEqual(['e1rm', 'weight']);
    expect(kinds([bench(0, set(135, 8)), bench(1, set(135, 8), set(135, 8))])[1]).toEqual(['volume']);
  });
  it('find the most reps at a weight, unless a heavier set already had as many', () => {
    expect(kinds([bench(0, set(100, 15), set(100, 15)), bench(1, set(100, 16))])[1]).toEqual(['reps']);
    const before = [bench(0, set(100, 5)), bench(1, set(140, 10))];
    expect(kinds([...before, bench(2, set(100, 8))])[2]).toEqual([]);
    expect(kinds([...before, bench(2, set(95, 13))])[2]).toEqual([]);
  });
  it('ignore warm-ups and sets that were not done', () => {
    expect(kinds([bench(0, set(135, 8)), bench(1, set(315, 8, { type: 'warmup' }), set(405, 8, { done: false }), set(135, 1))])[1]).toEqual([]);
  });
  it('use reps for bodyweight and time for holds', () => {
    const pull = (n: number, reps: number, weight: number | null = null) => day(n, [ex('pullup', [set(weight, reps)])]);
    expect(kinds([pull(0, 8), pull(1, 9), pull(2, 9, 0)])).toEqual([[], ['reps'], []]);
    // The first time with added weight is a baseline too.
    expect(kinds([pull(0, 8), pull(1, 5, 25), pull(2, 5, 35)])[1]).toEqual([]);
    expect(kinds([pull(0, 8), pull(1, 5, 25), pull(2, 5, 35)])[2]).toEqual(['e1rm', 'volume', 'weight']);
    const plank = (n: number, sec: number) => day(n, [ex('plank', [set(null, sec)], { hold: true })]);
    expect(kinds([plank(0, 45), plank(1, 60)])[1]).toEqual(['time']);
  });
  it('do not reward more help from an assisted machine', () => {
    const dip = (n: number, w: number) => day(n, [ex('assisteddipmachine', [set(w, 8)], { name: 'Assisted Dip Machine' })]);
    expect(kinds([dip(0, 40), dip(1, 90)])[1]).toEqual([]);
  });
  it('add up an exercise that is in a workout twice', () => {
    const twice = day(1, [ex('bench', [set(135, 8)]), ex('row', [set(50, 5)]), ex('bench', [set(135, 8)])]);
    expect(insights([bench(0, set(135, 8)), twice]).hits.get(twice.id)!.filter((h) => h.exercise === 'bench').map((h) => h.best.kind)).toEqual(['volume']);
  });
  it('find the longest workout and the most weight in one', () => {
    const list = [bench(0, set(100, 10)), bench(1, set(100, 10)), day(2, [ex('squat', [set(300, 10)])], { end: NOON + 2 * DAY + 72e5 })];
    expect(kinds(list, true)[1]).toEqual([]);
    expect(kinds(list, true)[2]).toEqual(['longest', 'total']);
    expect(insights(list).longest).toMatchObject({ value: 120, workout: list[2]!.id });
    expect(insights(list).total!.value).toBeCloseTo(toKg(3000, 'lb'));
  });
  it('follow the dates, not the order they were saved in, and are worked out again after an edit', () => {
    const [a, b, c] = [bench(0, set(135, 8)), bench(1, set(145, 8)), bench(2, set(140, 8))];
    expect(kinds([c, b, a])).toEqual(kinds([a, b, c]));
    expect(kinds([a, b, c])[2]).toEqual([]);
    // Deleting the middle one, or correcting it, makes the last one the record.
    expect(kinds([a, c])[1]).toContain('weight');
    expect(kinds([a, { ...b, exercises: [ex('bench', [set(135, 8)])] }, c])[2]).toContain('weight');
    // Moved to before everything, it becomes the baseline.
    expect(kinds([a, { ...b, start: NOON - DAY, end: NOON - DAY + 36e5 }, c])).toEqual([[], [], []]);
  });
  it('keep the set, the day and the workout of each best', () => {
    const list = [bench(0, set(135, 8)), bench(1, set(140, 5), set(100, 12))];
    const best = insights(list).bests.get('bench')!;
    expect(best.weight).toMatchObject({ at: list[1]!.start, workout: list[1]!.id, set: { weight: 140, reps: 5 } });
    // 135 x 8 is still the best estimate.
    expect(best.e1rm).toMatchObject({ at: list[0]!.start, set: { weight: 135, reps: 8 } });
    expect(best.reps).toBeUndefined();
  });
});

describe('a record during a workout', () => {
  const history = [bench(0, set(135, 8), set(135, 8))];
  const now = (...sets: WSet[]) => workout([ex('bench', sets)], { start: NOON + 5 * DAY, end: null });
  it('shows for the set that earned it', () => {
    expect(liveHit(history, now(set(140, 8)), 0, 0)?.kind).toBe('weight');
    expect(liveHit(history, now(set(135, 9)), 0, 0)?.kind).toBe('e1rm');
    expect(liveHit(history, now(set(135, 8)), 0, 0)).toBeNull();
  });
  it('does not repeat for the next set with the same numbers, but does for a better one', () => {
    const w = now(set(140, 8), set(140, 8), set(145, 8));
    expect(liveHit(history, w, 0, 1)).toBeNull();
    expect(liveHit(history, w, 0, 2)?.kind).toBe('weight');
  });
  it('is quiet for warm-ups, unchecked sets and anything new', () => {
    expect(liveHit(history, now(set(400, 8, { type: 'warmup' })), 0, 0)).toBeNull();
    expect(liveHit(history, now(set(400, 8, { done: false })), 0, 0)).toBeNull();
    expect(liveHit([], now(set(400, 8), set(500, 8)), 0, 1)).toBeNull();
    expect(liveHit(history, now(set(400, 8)), 3, 0)).toBeNull();
  });
});
