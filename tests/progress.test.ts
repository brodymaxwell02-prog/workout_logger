import { describe, expect, it } from 'vitest';
import { addDays, dayKey, fromKey, monthOf } from '@/domain/days';
import { makeLibrary } from '@/domain/library';
import { breakdown, buckets, logged, measuresOf, points, since, ticks } from '@/domain/progress';
import { countedSets } from '@/domain/stats';
import { toKg } from '@/domain/units';
import { DAY, ex, NOON, set, workout } from './make';

const at = (...d: [number, number, number, number?]) => new Date(d[0], d[1] - 1, d[2], d[3] ?? 12).getTime();
const on = (start: number, exercises = [ex('benchpress', [set(100, 10)])]) => workout(exercises, { start, end: start + 36e5 });
const one = () => 1;

describe('days', () => {
  it('are written the same way in every time zone, and survive the clocks changing', () => {
    expect(dayKey(at(2026, 1, 5, 0))).toBe('2026-01-05');
    expect(dayKey(new Date(2026, 11, 31, 23, 59).getTime())).toBe('2026-12-31');
    expect(fromKey('2026-03-08').getDate()).toBe(8);
    expect(addDays('2026-03-07', 1)).toBe('2026-03-08');
    expect(addDays('2026-03-08', 1)).toBe('2026-03-09');
    expect(addDays('2026-11-01', 1)).toBe('2026-11-02');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
  });
  it('make whole weeks of a month', () => {
    const m = monthOf(2026, 11, 'monday');
    expect(m.length % 7).toBe(0);
    expect(m.slice(0, 2).map((d) => d?.getDate())).toEqual([undefined, 1]);
    expect(m.filter(Boolean)).toHaveLength(31);
    expect(monthOf(2026, 11, 'sunday').slice(0, 3).map((d) => d?.getDate())).toEqual([undefined, undefined, 1]);
    expect(monthOf(2028, 1, 'monday').filter(Boolean)).toHaveLength(29);
  });
});

describe('ranges', () => {
  it('count today as one of the days', () => {
    expect(since('7', NOON)).toBe(at(2026, 12, 23, 0));
    expect(since('30', NOON)).toBe(at(2026, 11, 30, 0));
    expect(since('all', NOON)).toBe(0);
  });
  it('group by day, week, month or year, with no gaps', () => {
    const list = [on(NOON), on(NOON - DAY), on(NOON - DAY - 36e5), on(at(2026, 11, 1))];
    const week = buckets(list, '7', NOON, 'monday', one);
    expect(week.map((b) => b.value)).toEqual([0, 0, 0, 0, 0, 2, 1]);
    const ninety = buckets(list, '90', NOON, 'monday', one);
    expect(ninety).toHaveLength(14);
    expect(ninety.at(-1)).toMatchObject({ from: at(2026, 12, 28, 0), value: 3 });
    expect(ninety.reduce((n, b) => n + b.value, 0)).toBe(4);
    expect(buckets(list, '365', NOON, 'monday', one)).toHaveLength(13);
    expect(buckets([on(at(2019, 5, 5)), on(NOON)], 'all', NOON, 'monday', one).map((b) => b.value)).toEqual([1, 0, 0, 0, 0, 0, 0, 1]);
  });
  it('add up to the same total as the range, even when the first week is cut off', () => {
    const list = Array.from({ length: 200 }, (_, i) => on(NOON - i * DAY));
    for (const r of ['7', '30', '90', '180', '365', 'all'] as const) {
      const inside = list.filter((w) => w.start >= since(r, NOON)).length;
      expect(buckets(list, r, NOON, 'sunday', one).reduce((n, b) => n + b.value, 0)).toBe(inside);
    }
  });
  it('put each day in one week when the clocks change', () => {
    const list = Array.from({ length: 28 }, (_, i) => on(at(2026, 2, 20 + i)));
    expect(buckets(list, '30', at(2026, 3, 19), 'sunday', one).map((b) => b.value)).toEqual([2, 7, 7, 7, 5]);
  });
  it('work with nothing at all', () => {
    expect(buckets([], 'all', NOON, 'monday', one)).toHaveLength(1);
    expect(breakdown([], makeLibrary([]), 'muscle')).toEqual([]);
    expect(logged([])).toEqual([]);
  });
});

describe('one exercise over time', () => {
  const list = [
    on(NOON, [ex('benchpress', [set(45, 10, { type: 'warmup' }), set(135, 5), set(100, 15)])]),
    on(NOON - 9 * DAY, [ex('benchpress', [set(130, 5)]), ex('pullup', [set(null, 9)]), ex('plank', [set(null, 60)], { hold: true })]),
  ];
  it('gives one point for each workout, oldest first', () => {
    expect(points(list, 'benchpress', 'weight', 0).map((p) => Math.round(p.value / 0.45359237))).toEqual([130, 135]);
    expect(points(list, 'benchpress', 'reps', 0).map((p) => p.value)).toEqual([5, 15]);
    expect(points(list, 'benchpress', 'volume', 0).at(-1)!.value).toBeCloseTo(toKg(135 * 5 + 1500, 'lb'));
    expect(points(list, 'benchpress', 'e1rm', 0).at(-1)!.value).toBeCloseTo(toKg(157.5, 'lb'));
    expect(points(list, 'benchpress', 'weight', NOON - DAY)).toHaveLength(1);
  });
  it('offers only what makes sense for it', () => {
    expect(measuresOf(list, 'benchpress')).toEqual(['e1rm', 'weight', 'reps', 'volume']);
    expect(measuresOf(list, 'pullup')).toEqual(['reps']);
    expect(measuresOf(list, 'plank')).toEqual(['time']);
    expect(measuresOf([on(NOON, [ex('benchpress', [set(100, 20)])])], 'benchpress')).toEqual(['weight', 'reps', 'volume']);
    expect(measuresOf(list, 'nope')).toEqual([]);
  });
  it('lists what was logged, most often first', () => {
    expect(logged(list).map((x) => [x.id, x.times])).toEqual([['benchpress', 2], ['pullup', 1], ['plank', 1]]);
  });
});

describe('the breakdown', () => {
  const lib = makeLibrary([]);
  it('gives full credit to the main muscle and half to the others, once each', () => {
    // Bench works chest, then shoulders and triceps.
    expect(breakdown([on(NOON, [ex('benchpress', [set(100, 10), set(100, 10), set(45, 10, { type: 'warmup' })])])], lib, 'muscle').map((r) => [r.name, r.sets])).toEqual([['Chest', 2], ['Shoulders', 1], ['Triceps', 1]]);
    // Squat works quads and hamstrings, which are both legs. Legs still get one credit.
    expect(breakdown([on(NOON, [ex('backsquat', [set(100, 10)])])], lib, 'muscle').find((r) => r.name === 'Legs')!.sets).toBe(1);
  });
  it('adds up by exercise to exactly what was done', () => {
    const w = on(NOON, [ex('benchpress', [set(100, 10)]), ex('gone', [set(50, 10)], { name: 'My old lift' }), ex('pullup', [set(null, 5)])]);
    const rows = breakdown([w], lib, 'exercise');
    expect(rows.reduce((n, r) => n + r.sets, 0)).toBe(countedSets(w));
    expect(rows.find((r) => r.name === 'My old lift')!.kg).toBeCloseTo(toKg(500, 'lb'));
  });
});

describe('numbers beside a chart', () => {
  it('are round and hold every value', () => {
    expect(ticks(0, 9400, true)).toEqual([0, 5000, 10000]);
    expect(ticks(0, 3, true)).toEqual([0, 1, 2, 3]);
    const t = ticks(131, 157.5, false);
    expect(t[0]).toBeLessThanOrEqual(131);
    expect(t.at(-1)).toBeGreaterThanOrEqual(157.5);
  });
  it('still work with one value, or only zeros', () => {
    for (const t of [ticks(135, 135, false), ticks(0, 0, true), ticks(0.4, 0.4, false)]) {
      expect(t.length).toBeGreaterThan(1);
      expect(t.every(Number.isFinite)).toBe(true);
      expect(t[0]).toBeGreaterThanOrEqual(0);
    }
  });
});
