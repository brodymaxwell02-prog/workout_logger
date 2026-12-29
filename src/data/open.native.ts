import { openDatabaseAsync } from 'expo-sqlite';
import { sqliteStore } from './sqlite';
import type { Store } from './store';

export const openStore = async (): Promise<Store> => {
  const db = await openDatabaseAsync('workout-logger.db');
  return sqliteStore({
    exec: (sql) => db.execAsync(sql),
    run: async (sql, ...args) => void (await db.runAsync(sql, ...args)),
    all: (sql, ...args) => db.getAllAsync(sql, ...args),
    close: () => db.closeAsync(),
  });
};
