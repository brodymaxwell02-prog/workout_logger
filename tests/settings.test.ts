import { describe, expect, it } from 'vitest';
import { DEFAULTS, readSettings } from '@/domain/settings';

describe('readSettings', () => {
  it('gives the defaults when nothing usable is saved', () => {
    for (const raw of [undefined, null, 'x', 3, []]) expect(readSettings(raw)).toEqual(DEFAULTS);
  });
  it('keeps good values and replaces only the bad ones', () => {
    expect(readSettings({ units: 'kg', look: 'pink', restSeconds: 'soon', weekStart: 'sunday' })).toEqual({
      ...DEFAULTS,
      units: 'kg',
      weekStart: 'sunday',
    });
  });
  it('keeps the rest timer between 15 seconds and 10 minutes', () => {
    expect(readSettings({ restSeconds: 1 }).restSeconds).toBe(15);
    expect(readSettings({ restSeconds: 9999 }).restSeconds).toBe(600);
    expect(readSettings({ restSeconds: 105.4 }).restSeconds).toBe(105);
    expect(readSettings({ restSeconds: NaN }).restSeconds).toBe(90);
  });
  it('has no food goals until they are set, and drops ones that make no sense', () => {
    expect(DEFAULTS.goals).toBeNull();
    expect(readSettings({ goals: { protein: 180, carbs: 260, fat: 75 } }).goals).toEqual({ protein: 180, carbs: 260, fat: 75 });
    for (const goals of [{}, 5, { protein: -1, carbs: 1, fat: 1 }, { protein: 1, carbs: 'x', fat: 1 }, { protein: 0, carbs: 0, fat: 0 }, { protein: 1e9, carbs: 1, fat: 1 }]) expect(readSettings({ goals }).goals).toBeNull();
  });
  it('keeps a name and when a backup was made, if they make sense', () => {
    expect(readSettings({ name: '  Sam ', backedUp: 5, remindAfter: 6, remind: '30' })).toMatchObject({ name: 'Sam', backedUp: 5, remindAfter: 6, remind: '30' });
    expect(readSettings({ name: 7, backedUp: 'x', remindAfter: -1, remind: 14 })).toEqual(DEFAULTS);
    expect(readSettings({ name: 'x'.repeat(99) }).name).toHaveLength(30);
  });
  it('drops anything it does not know', () => {
    expect(readSettings({ admin: true })).toEqual(DEFAULTS);
  });
});
