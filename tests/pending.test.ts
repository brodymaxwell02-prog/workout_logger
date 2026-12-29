import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { idbStore } from '@/data/idb';
import { withPending, type Notes } from '@/data/pending';
import type { Store } from '@/data/store';
import type { Rec } from '@/domain/records';

/** A stand-in for localStorage. */
const memory = () => {
  const m = new Map<string, string>();
  const notes: Notes = {
    keys: () => [...m.keys()],
    get: (k) => m.get(k) ?? null,
    set: (k, v) => void m.set(k, v),
    remove: (k) => void m.delete(k),
  };
  return { m, notes };
};
const closed = async (_id: string, job: () => Promise<void>) => job();
const stillOpen = async () => {};
/** The app closing before a save lands: storage is asked, and never answers. */
const dying = (s: Store): Store => ({ ...s, write: () => new Promise(() => {}) });
const rec = (id: string, data: unknown, updatedAt = 1): Rec => ({ kind: 'settings', id, updatedAt, data });
let n = 0;
const db = () => idbStore(`p${n++}`);

describe('changes that were not saved before the app closed', () => {
  it('are finished on the next opening, in order, even within the same moment', async () => {
    const [s, { m, notes }] = [await db(), memory()];
    const app = await withPending(dying(s), notes, 'a', closed);
    void app.write([{ put: rec('x', 'first') }]);
    void app.write([{ put: rec('x', 'second') }, { put: rec('y', 1) }]);
    expect(await s.all()).toEqual([]);
    const next = await withPending(s, notes, 'b', closed);
    expect(await next.all()).toEqual([rec('x', 'second'), rec('y', 1)]);
    expect(m.size).toBe(0);
  });
  it('never replace something newer', async () => {
    const [s, { notes }] = [await db(), memory()];
    void (await withPending(dying(s), notes, 'a', closed)).write([{ put: rec('x', 'old', 1) }]);
    await s.write([{ put: rec('x', 'new', 2) }]);
    expect(await (await withPending(s, notes, 'b', closed)).all()).toEqual([rec('x', 'new', 2)]);
  });
  it('are left alone while the tab that made them is still open', async () => {
    const [s, { m, notes }] = [await db(), memory()];
    void (await withPending(dying(s), notes, 'a', closed)).write([{ put: rec('x', 1) }]);
    expect(await (await withPending(s, notes, 'b', stillOpen)).all()).toEqual([]);
    expect(m.size).toBe(1);
  });
  it('do not come back after everything is deleted', async () => {
    const [s, { m, notes }] = [await db(), memory()];
    void (await withPending(dying(s), notes, 'a', closed)).write([{ put: rec('x', 1) }]);
    await (await withPending(s, notes, 'b', stillOpen)).write([{ clear: true }]);
    expect(m.size).toBe(0);
  });
  it('are skipped when the note is damaged', async () => {
    const [s, { m, notes }] = [await db(), memory()];
    m.set('workout-logger-pending:a:000000000', '{oops');
    m.set('workout-logger-pending:a:000000001', '"x"');
    expect(await (await withPending(s, notes, 'b', closed)).all()).toEqual([]);
    expect(m.size).toBe(0);
  });
});

describe('ordinary saves', () => {
  it('leave no note behind, whether they work or fail', async () => {
    const [s, { m, notes }] = [await db(), memory()];
    const app = await withPending(s, notes, 'a', closed);
    await app.write([{ put: rec('x', 1) }]);
    expect(m.size).toBe(0);
    const full = await withPending({ ...s, write: async () => Promise.reject(new Error('full')) }, notes, 'a', closed);
    await expect(full.write([{ put: rec('x', 2) }])).rejects.toThrow('full');
    expect(m.size).toBe(0);
  });
  it('still work when notes cannot be kept', async () => {
    const [s, { notes }] = [await db(), memory()];
    const app = await withPending(s, { ...notes, set: () => { throw new Error('full'); } }, 'a', closed);
    await app.write([{ put: rec('x', 1) }]);
    expect(await app.all()).toHaveLength(1);
  });
});
