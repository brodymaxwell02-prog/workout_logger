import { describe, expect, it } from 'vitest';
import { mealId, type Meals } from '@/domain/meals';
import { backupDue, SNOOZE } from '@/domain/reminder';
import { DEFAULTS, type Settings } from '@/domain/settings';
import { DAY, NOON, workout } from './make';

const did = (...ago: number[]) => ago.map((d) => workout([], { id: `w${d}`, start: NOON - d * DAY, end: NOON - d * DAY + 36e5 }));
const ate = (day: string): Meals => ({ [mealId(day, 'lunch')]: { day, slot: 'lunch', foods: [] } });
const due = (s: Partial<Settings>, w = did(1, 20), m: Meals = {}) => backupDue({ ...DEFAULTS, ...s }, w, m, NOON);

describe('the backup reminder', () => {
  it('waits two weeks after the first thing logged', () => {
    expect(due({})).toBe(true);
    expect(due({}, did(1, 13))).toBe(false);
    expect(due({}, [])).toBe(false);
  });
  it('waits two weeks after a backup, and only shows if something was logged since', () => {
    expect(due({ backedUp: NOON - 15 * DAY })).toBe(true);
    expect(due({ backedUp: NOON - 13 * DAY })).toBe(false);
    expect(due({ backedUp: NOON - 15 * DAY }, did(16, 40))).toBe(false);
  });
  it('counts meals too', () => {
    const day = (ago: number) => new Date(NOON - ago * DAY).toLocaleDateString('en-CA');
    expect(due({}, [], ate(day(20)))).toBe(true);
    expect(due({ backedUp: NOON - 15 * DAY }, did(40), ate(day(2)))).toBe(true);
  });
  it('can wait longer, be put off, or be turned off', () => {
    expect(due({ remind: '30' })).toBe(false);
    expect(due({ remind: '30' }, did(1, 31))).toBe(true);
    expect(due({ remind: 'off' }, did(1, 400))).toBe(false);
    expect(due({ remindAfter: NOON + DAY })).toBe(false);
    expect(due({ remindAfter: NOON - DAY })).toBe(true);
  });
  it('goes away at once, though the screen was opened a while before', () => {
    expect(due({ backedUp: NOON + 36e5 })).toBe(false);
    expect(due({ remindAfter: NOON + 36e5 + SNOOZE })).toBe(false);
  });
  it('is not fooled by a clock that was wrong', () => {
    expect(due({ backedUp: NOON + 400 * DAY })).toBe(true);
    expect(due({ remindAfter: NOON + 400 * DAY })).toBe(true);
  });
});
