import { idbStore } from './idb';
import { withPending, type Notes, type WhenClosed } from './pending';
import type { Store } from './store';
import { tellTabs } from './tabs';

const notes: Notes = {
  keys: () => Object.keys(localStorage),
  get: (key) => localStorage.getItem(key),
  set: (key, value) => localStorage.setItem(key, value),
  remove: (key) => localStorage.removeItem(key),
};

const tab = (id: string) => `workout-logger-tab-${id}`;

/** Each open tab holds a lock with its own name, which the browser lets go of when the tab closes. */
const holdTab = (id: string): Promise<void> =>
  new Promise((ready) => {
    navigator.locks
      .request(tab(id), () => {
        ready();
        return new Promise(() => {});
      })
      .catch(() => ready());
  });

// A tab that just closed can take a moment to let go, so wait up to a second for it.
const whenClosed: WhenClosed = (id, job) =>
  navigator.locks ? navigator.locks.request(tab(id), { signal: AbortSignal.timeout(1000) }, job) : job();

export const openStore = async (): Promise<Store> => {
  const saved = await idbStore();
  const store: Store = { ...saved, write: async (ops) => { await saved.write(ops); tellTabs(); } };
  // Asks the browser not to clear this app's data when the phone runs low on space.
  navigator.storage?.persist?.().catch(() => {});
  try {
    localStorage.length;
  } catch {
    return store;
  }
  const me = Date.now().toString(36) + Math.random().toString(36).slice(2);
  if (navigator.locks) await holdTab(me);
  return withPending(store, notes, me, whenClosed);
};
