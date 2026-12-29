import type { Rec } from '@/domain/records';
import type { Store } from './store';

/** The few database calls this needs, so tests can use a different SQLite library than the phone does. */
export type SqlDb = {
  exec(sql: string): Promise<void>;
  run(sql: string, ...args: (string | number)[]): Promise<void>;
  all<T>(sql: string, ...args: (string | number)[]): Promise<T[]>;
  close(): Promise<void>;
};

type Row = { kind: Rec['kind']; id: string; updated_at: number; data: string };
const toRec = (r: Row): Rec => ({ kind: r.kind, id: r.id, updatedAt: r.updated_at, data: JSON.parse(r.data) });

/** The App Store version. */
export const sqliteStore = async (db: SqlDb): Promise<Store> => {
  await db.exec(
    `PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA secure_delete = ON;
     CREATE TABLE IF NOT EXISTS records (
       kind TEXT NOT NULL, id TEXT NOT NULL, updated_at REAL NOT NULL, data TEXT NOT NULL,
       PRIMARY KEY (kind, id)
     );`,
  );
  // One connection can only hold one transaction, so writes wait their turn.
  let queue: Promise<unknown> = Promise.resolve();
  const inTurn = <T>(job: () => Promise<T>): Promise<T> => {
    const next = queue.then(job);
    queue = next.catch(() => {});
    return next;
  };
  return {
    all: (kind) =>
      inTurn(async () =>
        (kind
          ? await db.all<Row>('SELECT * FROM records WHERE kind = ?', kind)
          : await db.all<Row>('SELECT * FROM records')
        ).map(toRec),
      ),
    get: (kind, id) =>
      inTurn(async () => {
        const [row] = await db.all<Row>('SELECT * FROM records WHERE kind = ? AND id = ?', kind, id);
        return row && toRec(row);
      }),
    write: (ops) =>
      inTurn(async () => {
        await db.exec('BEGIN IMMEDIATE');
        try {
          for (const op of ops) {
            if ('put' in op) {
              const { kind, id, updatedAt, data } = op.put;
              const json = JSON.stringify(data);
              if (json === undefined) throw new TypeError('Only plain data can be saved');
              await db.run('INSERT OR REPLACE INTO records VALUES (?, ?, ?, ?)', kind, id, updatedAt, json);
            } else if ('remove' in op) {
              await db.run('DELETE FROM records WHERE kind = ? AND id = ?', op.remove.kind, op.remove.id);
            } else await db.exec('DELETE FROM records');
          }
          await db.exec('COMMIT');
        } catch (e) {
          await db.exec('ROLLBACK').catch(() => {});
          throw e;
        }
      }),
    close: () => inTurn(() => db.close()),
  };
};
