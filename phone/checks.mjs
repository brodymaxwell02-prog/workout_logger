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
/** The numbers in the first two exercises of the workout that is going on. */
const firstTwo = (list) => of(list, 'active')[0]?.data.exercises.slice(0, 2).flatMap((x) => x.sets.map((s) => `${s.weight}x${s.reps}`)).join();

export const CHECKS = {
  close: (list) => {
    const set = of(list, 'active')[0]?.data.exercises[0].sets[0];
    return [['the checked set is saved', set?.done === true], ['with the weight that was typed', set?.weight === 135, set?.weight]];
  },
  refused: (list) => {
    const set = of(list, 'active')[0]?.data.exercises[0].sets[0];
    return [['the set is saved with the weight that was typed', set?.done === true && set.weight === 100, set?.weight]];
  },
  quick: (list) => {
    const typed = firstTwo(list);
    return [['every digit typed fast is saved', typed === '111x22,333x44,555x66,777x88,999x11,222x33', typed]];
  },
  typing: (list) => {
    const typed = firstTwo(list);
    return [['every digit is saved, and a new number replaces the old one', typed === '79x8,234.5x25,345.5x36,456.5x47,567.5x58,678.5x69', typed]];
  },
  workout: (list) => {
    const [w] = of(list, 'workout');
    const sets = w?.data.exercises.flatMap((x) => x.sets) ?? [];
    return [
      ['the workout is saved with only its checked sets', !!w && !of(list, 'active').length && sets.length === 2 && sets.every((s) => s.done)],
      ['the numbers are the ones typed', sets.map((s) => s.weight).join() === '135,50', sets.map((s) => s.weight).join()],
    ];
  },
  photo: (list, data) => {
    const [p] = of(list, 'photo');
    const bytes = p ? Buffer.from(p.data.split(',')[1], 'base64').toString('latin1') : '';
    const left = readdirSync(join(data, 'Library/Caches'), { recursive: true }).filter((f) => /\.(jpe?g|png|heic)$/i.test(f));
    return [
      ['the photo is saved small', bytes.length > 1000 && bytes.length < 400_000, bytes.length],
      ['the photo holds no location', !!p && !/GPS|SecretCam/.test(bytes)],
      ['no copy of the photo stays behind', !left.length, left.join()],
    ];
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

/** Reads a .bmp picture of a dark screen: are there near-white pixels in the top left, where the clock is? */
export const brightTop = (bmp) => {
  const [from, width, height, bits] = [bmp.readUInt32LE(10), bmp.readInt32LE(18), bmp.readInt32LE(22), bmp.readUInt16LE(28)];
  const [h, step] = [Math.abs(height), bits / 8];
  const row = Math.ceil((width * step) / 4) * 4;
  let bright = 0;
  for (let y = 0; y < h * 0.055; y++) {
    const at = from + (height > 0 ? h - 1 - y : y) * row;
    for (let x = 0; x < width * 0.4; x++) if (Math.min(...bmp.subarray(at + x * step, at + x * step + 3)) > 200) bright++;
  }
  return bright > 30;
};
