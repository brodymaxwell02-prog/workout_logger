import { KINDS, readData, type Rec } from './records';

// The first name of this app. It stays, so backups made under that name still open.
const APP = 'workout-logger';
// Goes up when older versions of the app could not read the file. This version reads every one so far.
const VERSION = 3;

export const makeBackup = (records: Rec[], now: Date): string =>
  JSON.stringify({ app: APP, version: VERSION, savedAt: now.toISOString(), records }, null, 1);

export type BackupResult = { ok: true; recs: Rec[] } | { ok: false; why: string };

const no = (why: string): BackupResult => ({ ok: false, why });

const good = (r: unknown): r is Rec => {
  if (typeof r !== 'object' || r === null) return false;
  const { kind, id, updatedAt, data } = r as Record<string, unknown>;
  return (
    KINDS.includes(kind as never) &&
    typeof id === 'string' &&
    id !== '' &&
    typeof updatedAt === 'number' &&
    data !== undefined &&
    readData(kind as Rec['kind'], data) !== null
  );
};

/** Checks a whole backup file before any of it is used. */
export const readBackup = (text: string): BackupResult => {
  let file: Record<string, unknown> | null = null;
  try {
    file = JSON.parse(text);
  } catch {
    // Handled below, the same way as a file from another app.
  }
  if (file?.app !== APP || typeof file.version !== 'number') return no('That is not a backup file from The Maine Fitness App.');
  if (file.version > VERSION)
    return no('That backup is from a newer version of the app. Update the app, then try again.');
  const list = file.records;
  if (!Array.isArray(list) || !list.every(good) || new Set(list.map((r) => `${r.kind} ${r.id}`)).size !== list.length)
    return no('That backup file is damaged, so nothing was changed.');
  return { ok: true, recs: list.map(({ kind, id, updatedAt, data }) => ({ kind, id, updatedAt, data })) };
};
