import type { Rec } from '@/domain/records';
import type { Op, Store } from './store';

/** A small store that saves instantly, such as localStorage. */
export type Notes = {
  keys(): string[];
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
};

/** Runs `job` once the tab called `id` has closed. Does nothing if that tab stays open. */
export type WhenClosed = (id: string, job: () => Promise<void>) => Promise<void>;

const PREFIX = 'workout-logger-pending:';

const newest = async (store: Store, ops: Op[]): Promise<Op[]> => {
  const keep: Op[] = [];
  for (const op of ops) {
    if ('put' in op) {
      const saved: Rec | undefined = await store.get(op.put.kind, op.put.id);
      if (saved && saved.updatedAt > op.put.updatedAt) continue;
    }
    keep.push(op);
  }
  return keep;
};

/**
 * Makes sure a change survives even if the app closes in the same moment. Browser databases take a little time
 * to save, so each change is noted first in a store that does not. The note goes once the change is saved. If the
 * app closes in between, the next opening finds the note and finishes the job.
 */
export const withPending = async (store: Store, notes: Notes, me: string, whenClosed: WhenClosed): Promise<Store> => {
  const left = (id = '') => notes.keys().filter((k) => k.startsWith(PREFIX + id)).sort();

  const finish = async (id: string) => {
    for (const key of left(`${id}:`)) {
      let ops: unknown;
      try {
        ops = JSON.parse(notes.get(key) ?? '');
      } catch {
        // A damaged note cannot be finished, so it is dropped below.
      }
      if (Array.isArray(ops)) await store.write(await newest(store, ops));
      notes.remove(key);
    }
  };
  const others = new Set(left().map((k) => k.slice(PREFIX.length).split(':')[0]!));
  for (const id of others) {
    // If this fails the notes stay, and the next opening tries again.
    await whenClosed(id, () => finish(id)).catch(() => {});
  }

  let count = 0;
  return {
    ...store,
    async write(ops) {
      // Replacing or deleting everything is only true once it is done, so it is never finished later.
      if (ops.some((op) => 'clear' in op)) {
        await store.write(ops);
        left().forEach((k) => notes.remove(k));
        return;
      }
      const key = `${PREFIX}${me}:${String(count++).padStart(9, '0')}`;
      try {
        notes.set(key, JSON.stringify(ops));
      } catch {
        // No room for a note. The change below is still saved the normal way.
      }
      try {
        await store.write(ops);
      } finally {
        notes.remove(key);
      }
    },
  };
};
