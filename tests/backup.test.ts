import { describe, expect, it } from 'vitest';
import { makeBackup, readBackup } from '@/domain/backup';
import type { Rec } from '@/domain/records';

const recs: Rec[] = [{ kind: 'settings', id: 'main', updatedAt: 5, data: { units: 'kg' } }];
const file = (change: object) => JSON.stringify({ ...JSON.parse(makeBackup(recs, new Date(0))), ...change });
const why = (text: string) => {
  const r = readBackup(text);
  return r.ok ? 'accepted' : r.why;
};

describe('backup files', () => {
  it('come back exactly as they were saved', () => {
    expect(readBackup(makeBackup(recs, new Date(0)))).toEqual({ ok: true, recs });
  });
  it('can be empty', () => {
    expect(readBackup(makeBackup([], new Date(0)))).toEqual({ ok: true, recs: [] });
  });
  it('are refused when they are not from this app', () => {
    for (const text of ['', 'hello', '[]', 'null', '{"records":[]}', file({ app: 'other' })])
      expect(why(text)).toBe('That is not a backup file from The Maine Fitness App.');
  });
  it('are refused when a newer version made them', () => {
    expect(why(file({ version: 99 }))).toBe('That backup is from a newer version of the app. Update the app, then try again.');
  });
  it('are refused when any record is damaged', () => {
    const one = recs[0]!;
    for (const records of [
      'x',
      [null],
      [{ ...one, kind: 'mystery' }],
      [{ ...one, id: '' }],
      [{ ...one, updatedAt: 'today' }],
      [{ kind: 'settings', id: 'main', updatedAt: 1 }],
      [one, one],
    ])
      expect(why(file({ records }))).toBe('That backup file is damaged, so nothing was changed.');
  });
});
