import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Rec } from '@/domain/records';
import type { Op, Store } from './store';

interface Schema extends DBSchema {
  records: { key: [string, string]; value: Rec; indexes: { kind: string } };
}

type Db = IDBPDatabase<Schema>;

const connect = (name: string): Promise<Db> =>
  openDB<Schema>(name, 1, {
    upgrade(d) {
      d.createObjectStore('records', { keyPath: ['kind', 'id'] }).createIndex('kind', 'kind');
    },
    // Lets a newer version of the app, open in another tab, upgrade the database.
    blocking: (_old, _new, event) => (event.target as IDBDatabase).close(),
  });

const writeAll = async (db: Db, ops: Op[]) => {
  const tx = db.transaction('records', 'readwrite', { durability: 'strict' });
  const ended = tx.done.catch(() => {});
  const jobs: Promise<unknown>[] = [];
  try {
    // Everything is sent in one go, without waiting, so it is saved even if the app closes right after.
    for (const op of ops) {
      if ('put' in op) jobs.push(tx.store.put(op.put));
      else if ('remove' in op) jobs.push(tx.store.delete([op.remove.kind, op.remove.id]));
      else jobs.push(tx.store.clear());
    }
    tx.commit();
  } catch (e) {
    jobs.forEach((job) => job.catch(() => {}));
    try {
      tx.abort();
    } catch {
      // Already stopped by the browser.
    }
    await ended;
    throw e;
  }
  await Promise.all([...jobs, tx.done]);
};

/** The browser and home screen version. */
export const idbStore = async (name = 'workout-logger'): Promise<Store> => {
  let db = await connect(name);
  // iPhones can drop the connection while the app is in the background. Reconnect and try once more:
  // every job is all or nothing, so running it again is safe.
  const run = async <T>(job: (db: Db) => Promise<T>): Promise<T> => {
    try {
      return await job(db);
    } catch (e) {
      if (!['InvalidStateError', 'UnknownError'].includes((e as Error)?.name)) throw e;
      db = await connect(name);
      return job(db);
    }
  };
  return {
    all: (kind) => run((d) => (kind ? d.getAllFromIndex('records', 'kind', kind) : d.getAll('records'))),
    get: (kind, id) => run((d) => d.get('records', [kind, id])),
    write: (ops) => run((d) => writeAll(d, ops)),
    close: async () => db.close(),
  };
};
