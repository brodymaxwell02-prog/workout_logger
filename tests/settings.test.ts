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
  it('drops anything it does not know', () => {
    expect(readSettings({ admin: true })).toEqual(DEFAULTS);
  });
});
