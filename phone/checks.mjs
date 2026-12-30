// What has to be true in the app's own database once a flow has run.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const records = (data) => {
  const file = join(data, 'Documents/SQLite/workout-logger.db');
  if (!existsSync(file)) throw new Error('The app has no database.');
  const rows = execFileSync('sqlite3', ['-json', file, 'SELECT * FROM records'], { encoding: 'utf8', maxBuffer: 1e8 }).trim();
  return (rows ? JSON.parse(rows) : []).map((r) => ({ kind: r.kind, id: r.id, data: JSON.parse(r.data) }));
};
const of = (list, kind) => list.filter((r) => r.kind === kind);
const sorted = (list) => JSON.stringify(list.map(({ kind, id, data }) => [kind, id, data]).sort(([a, b], [c, d]) => (a + b < c + d ? -1 : 1)));

export const CHECKS = {
  close: (list) => [['the checked set is saved', of(list, 'active')[0]?.data.exercises[0].sets[0].done === true]],
  workout: (list) => {
    const [w] = of(list, 'workout');
    const sets = w?.data.exercises.flatMap((x) => x.sets) ?? [];
    return [
      ['the workout is saved with only its checked sets', !!w && !of(list, 'active').length && sets.length === 2 && sets.every((s) => s.done)],
      ['the numbers are the ones typed', sets.map((s) => s.weight).join() === '135,50'],
    ];
  },
  photo: (list) => {
    const [p] = of(list, 'photo');
    const bytes = p ? Buffer.from(p.data.split(',')[1], 'base64').toString('latin1') : '';
    return [['the photo is saved small', bytes.length > 1000 && bytes.length < 400_000, bytes.length], ['the photo holds no location', !!p && !/GPS|SecretCam/.test(bytes)]];
  },
  backup: (list, data) => {
    const file = JSON.parse(readFileSync(new URL('fixtures/backup.json', import.meta.url), 'utf8')).records;
    const rest = (all) => sorted(all.filter((r) => r.kind !== 'settings'));
    const [mine] = of(list, 'settings');
    const [theirs] = of(file, 'settings');
    const same = ['units', 'look', 'restSeconds', 'name', 'goals'].every((k) => JSON.stringify(mine?.data[k]) === JSON.stringify(theirs.data[k]));
    const left = readdirSync(join(data, 'Library/Caches'), { recursive: true }).filter((f) => /mainlift-.*\.json$/.test(f));
    return [['everything in the backup is in the app, unchanged', rest(list) === rest(file)], ['the settings came along', same], ['no copy of a backup stays behind', !left.length, left.join()]];
  },
  erase: (list) => [['nothing is left', list.length === 0, sorted(list).slice(0, 300)]],
};
