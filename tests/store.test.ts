import 'fake-indexeddb/auto';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { idbStore } from '@/data/idb';
import { sqliteStore, type SqlDb } from '@/data/sqlite';
import type { Store } from '@/data/store';
import type { Rec } from '@/domain/records';

const nodeDb = (path: string): SqlDb => {
  const db = new DatabaseSync(path);
  return {
    exec: async (sql) => void db.exec(sql),
    run: async (sql, ...args) => void db.prepare(sql).run(...args),
    all: async <T>(sql: string, ...args: (string | number)[]) => db.prepare(sql).all(...args) as T[],
    close: async () => db.close(),
  };
};
let n = 0;
const versions: [string, () => () => Promise<Store>][] = [
  ['IndexedDB', () => { const name = `t${n++}`; return () => idbStore(name); }],
  ['SQLite', () => { const path = join(mkdtempSync(join(tmpdir(), 'wl-')), 'a.db'); return () => sqliteStore(nodeDb(path)); }],
];
const rec = (id: string, data: unknown = { v: id }, updatedAt = 1): Rec => ({ kind: 'settings', id, updatedAt, data });

describe.each(versions)('%s storage', (_, make) => {
  it('saves and reads back', async () => {
    const s = await make()();
    const data = { text: "it's \"fine\" 💪", n: 62.5, list: [1, null, { deep: true }] };
    await s.write([{ put: rec('a', data) }]);
    expect(await s.get('settings', 'a')).toEqual(rec('a', data));
    expect(await s.get('settings', 'b')).toBeUndefined();
    expect(await s.all('settings')).toHaveLength(1);
  });
  it('replaces a record with the same id', async () => {
    const s = await make()();
    await s.write([{ put: rec('a', 1) }]);
    await s.write([{ put: rec('a', 2, 9) }]);
    expect(await s.all()).toEqual([rec('a', 2, 9)]);
  });
  it('removes a record completely', async () => {
    const s = await make()();
    await s.write([{ put: rec('a') }, { put: rec('b') }]);
    await s.write([{ remove: { kind: 'settings', id: 'a' } }]);
    expect(await s.all()).toEqual([rec('b')]);
  });
  it('clears and refills in one go', async () => {
    const s = await make()();
    await s.write([{ put: rec('old') }]);
    await s.write([{ clear: true }, { put: rec('new') }]);
    expect(await s.all()).toEqual([rec('new')]);
  });
  it('changes nothing when part of a write fails', async () => {
    const s = await make()();
    await s.write([{ put: rec('a') }]);
    await expect(s.write([{ clear: true }, { put: rec('b') }, { put: rec('c', () => 1) }])).rejects.toThrow();
    expect(await s.all()).toEqual([rec('a')]);
    await s.write([{ put: rec('d') }]);
    expect(await s.all()).toHaveLength(2);
  });
  it('handles writes that overlap', async () => {
    const s = await make()();
    await Promise.all(Array.from({ length: 30 }, (_, i) => s.write([{ put: rec('a', i) }, { put: rec(`x${i}`) }])));
    expect(await s.all()).toHaveLength(31);
    expect((await s.get('settings', 'a'))?.data).toBe(29);
  });
  it('still has everything after closing and reopening', async () => {
    const open = make();
    const s = await open();
    await s.write([{ put: rec('a') }]);
    await s.close();
    expect(await (await open()).all()).toEqual([rec('a')]);
  });
});

it('IndexedDB storage reconnects when the phone drops the connection', async () => {
  const s = await idbStore('dropped');
  await s.write([{ put: rec('a') }]);
  await s.close();
  await s.write([{ put: rec('b') }]);
  expect(await s.all()).toHaveLength(2);
});
