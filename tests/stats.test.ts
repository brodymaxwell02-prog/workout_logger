import { describe, expect, it } from 'vitest';
import { bestText } from '@/domain/format';
import { countedSets, endOf, lastSets, minutes, previousFor, streak, thisWeek, volumeKg } from '@/domain/stats';
import { clock, inUnit, parseNumber, toKg } from '@/domain/units';
import { DAY, ex, NOON, set, workout } from './make';

describe('units', () => {
  it('show 135 lb as 135 lb, always, and convert only for the other unit', () => {
    expect(inUnit(set(135, 5), 'lb')).toBe(135);
    expect(inUnit(set(135, 5), 'kg')).toBe(61.2);
    expect(inUnit(set(62.5, 5, { unit: 'kg' }), 'kg')).toBe(62.5);
    expect(inUnit(set(null, 5), 'lb')).toBeNull();
    for (let w = 0; w <= 1000; w += 0.25) expect(Math.abs(toKg(w, 'lb') / 0.45359237 - w)).toBeLessThan(1e-9);
  });
  it('read what people type and refuse nonsense', () => {
    expect(['135', '62.5', '62,5', ' 5 ', '0', '.5', '62.'].map((t) => parseNumber(t, 2000, 2))).toEqual([135, 62.5, 62.5, 5, 0, 0.5, 62]);
    expect(parseNumber('', 2000, 2)).toBeNull();
    for (const bad of ['-5', 'abc', '1e9', '1.2.3', '1,2,3', '9999', '1.234', 'NaN']) expect(parseNumber(bad, 2000, 2)).toBeUndefined();
    expect(parseNumber('8.5', 999, 0)).toBeUndefined();
  });
  it('write times plainly', () => {
    expect([0, 5, 65, 600, 3665, -3, 89.6].map(clock)).toEqual(['0:00', '0:05', '1:05', '10:00', '1:01:05', '0:00', '1:30']);
  });
});

describe('workout numbers', () => {
  it('count finished sets that are not warm-ups', () => {
    const w = workout([ex('a', [set(45, 10, { type: 'warmup' }), set(100, 5), set(100, 5, { type: 'drop' }), set(100, 5, { done: false })])]);
    expect(countedSets(w)).toBe(2);
    expect(volumeKg(w)).toBeCloseTo(toKg(1000, 'lb'));
  });
  it('leave bodyweight and holds out of volume but not out of sets', () => {
    const w = workout([ex('pullup', [set(null, 8), set(0, 8)]), ex('plank', [set(25, 60)], { hold: true })]);
    expect(countedSets(w)).toBe(3);
    expect(volumeKg(w)).toBe(0);
  });
  it('measure length, at least one minute', () => {
    expect(minutes(workout([], { end: NOON + 45 * 6e4 }))).toBe(45);
    expect(minutes(workout([], { end: NOON - 5 }))).toBe(1);
  });
  it('end a forgotten workout at its last set, not hours later', () => {
    const last = NOON + 40 * 6e4;
    const w = workout([ex('a', [set(1, 1, { doneAt: NOON }), set(1, 1, { doneAt: last })])], { end: null });
    expect(endOf(w, last + 10 * 6e4)).toBe(last + 10 * 6e4);
    expect(endOf(w, last + 14 * 36e5)).toBe(last);
    expect(endOf(workout([ex('a', [set(1, 1, { doneAt: null })])], { end: null }), NOON + 9e7)).toBe(NOON + 9e7);
  });
});

describe('streak', () => {
  const on = (...days: number[]) => days.map((d) => workout([], { start: NOON - d * DAY }));
  it('counts weeks in a row, and this week cannot break it yet', () => {
    expect(streak([], NOON, 'monday')).toBe(0);
    expect(streak(on(0), NOON, 'monday')).toBe(1);
    expect(streak(on(3, 10, 17), NOON, 'monday')).toBe(3);
    expect(streak(on(0, 3, 10), NOON, 'monday')).toBe(3);
    expect(streak(on(0, 14), NOON, 'monday')).toBe(1);
    expect(streak(on(14), NOON, 'monday')).toBe(0);
  });
  it('follows the chosen start of the week', () => {
    // Sunday the 27th belongs to last week, or to this one when weeks start on Sunday.
    expect(streak(on(2, 3), NOON, 'monday')).toBe(1);
    expect(streak(on(2, 3), NOON, 'sunday')).toBe(2);
  });
  it('survives the clocks changing', () => {
    const sunday = new Date(2026, 2, 15, 12).getTime();
    expect(streak([0, 7, 14, 21].map((d) => workout([], { start: new Date(2026, 2, 15 - d, 12).getTime() })), sunday, 'sunday')).toBe(4);
  });
});

describe('this week', () => {
  it('has only workouts from this week', () => {
    const list = [workout([], { start: NOON }), workout([], { start: NOON - DAY }), workout([], { start: NOON - 2 * DAY })];
    expect(thisWeek(list, NOON, 'monday')).toHaveLength(2);
    expect(thisWeek(list, NOON, 'sunday')).toHaveLength(3);
  });
});

describe('last time', () => {
  const old = workout([ex('a', [set(90, 5)])], { start: NOON - 9 * DAY });
  const recent = workout([ex('b', [set(1, 1)]), ex('a', [set(45, 10, { type: 'warmup' }), set(100, 5), set(105, 4)])], { start: NOON - DAY });
  it('is the newest workout with that exercise, whatever order they come in', () => {
    expect(lastSets([recent, old], 'a')).toBe(recent.exercises[1]!.sets);
    expect(lastSets([old, recent], 'a')).toBe(recent.exercises[1]!.sets);
    expect(lastSets([old], 'zzz')).toEqual([]);
  });
  it('lines up warm-ups with warm-ups and working sets with working sets', () => {
    const last = lastSets([recent], 'a');
    const now = [set(1, 1), set(1, 1, { type: 'warmup' }), set(1, 1), set(1, 1)];
    expect(now.map((_, i) => previousFor(last, now, i)?.weight)).toEqual([100, 45, 105, undefined]);
  });
});

describe('records in words', () => {
  const at = { at: NOON, workout: 'w' };
  it('say what was done, in the person\u2019s unit', () => {
    const s = set(140, 5);
    expect(bestText({ kind: 'weight', value: s.kg!, set: s, ...at }, 'lb')).toBe('140 lb x 5');
    expect(bestText({ kind: 'weight', value: s.kg!, set: s, ...at }, 'kg')).toBe('63.5 kg x 5');
    expect(bestText({ kind: 'e1rm', value: toKg(163.333, 'lb'), set: s, ...at }, 'lb')).toBe('163.3 lb');
    expect(bestText({ kind: 'volume', value: toKg(12345, 'lb'), set: null, ...at }, 'lb')).toBe('12,345 lb');
    expect(bestText({ kind: 'reps', value: 1, set: set(null, 1), ...at }, 'lb')).toBe('1 rep');
    expect(bestText({ kind: 'reps', value: 9, set: set(135, 9), ...at }, 'lb')).toBe('9 reps at 135 lb');
    expect([45, 60, 95].map((value) => bestText({ kind: 'time', value, set: s, ...at }, 'lb'))).toEqual(['45 sec', '1:00', '1:35']);
    expect([1, 59, 60, 125].map((value) => bestText({ kind: 'longest', value, ...at }, 'lb'))).toEqual(['1 min', '59 min', '1 hr', '2 hr 5 min']);
  });
});
