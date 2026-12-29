import { idbStore } from './idb';
import type { Store } from './store';

export const openStore = async (): Promise<Store> => {
  const store = await idbStore();
  // Asks the browser not to clear this app's data when the phone runs low on space.
  navigator.storage?.persist?.().catch(() => {});
  return store;
};
