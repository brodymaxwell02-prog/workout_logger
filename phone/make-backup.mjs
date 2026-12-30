// Makes phone/fixtures/backup.json with the real website, so the iPhone app is tested with a file people really have.
// Run `npm run build` first. It only needs doing again when the backup format changes.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { past, run, seed } from '../e2e/lib.mjs';

const PHOTO = fileURLToPath(new URL('../e2e/fixtures/photo-with-location.jpg', import.meta.url));
const day = (ago) => new Date(Date.now() - ago * 864e5).toLocaleDateString('en-CA');
const oats = (id, amount) => ({ id, name: 'Oats', per: [400, 10, 70, 8], units: [['cup', 100], ['g', 1]], unit: 0, amount });

await run('make-backup', async ({ server, phone, ok }) => {
  const ctx = await phone({ serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const button = (name) => page.getByRole('button', { name, exact: true });
  const weeks = [1, 4, 8, 11, 15, 18, 22, 25, 29, 32];
  await seed(page, server.app, [
    ...weeks.map((ago, i) => past(`w${i}`, ago, i % 2
      ? [['barbellrow', 'Barbell Row', [[95, 8], [100 - i, 8], [100 - i, 7]]], ['latpulldown', 'Lat Pulldown', [[120 - i, 10], [120 - i, 9]]]]
      : [['benchpress', 'Bench Press', [[45, 10, 'warmup'], [155 - i * 3, 8], [155 - i * 3, 7]]], ['overheadpress', 'Overhead Press', [[75, 8], [75, 7]]]],
      i % 2 ? { name: 'Pull Day', routine: 'ppl-2' } : {})),
    { kind: 'meal', id: `${day(1)} breakfast`, updatedAt: 1, data: { day: day(1), slot: 'breakfast', foods: [oats('o1', 1)] } },
    { kind: 'meal', id: `${day(0)} breakfast`, updatedAt: 1, data: { day: day(0), slot: 'breakfast', foods: [oats('o2', 1.5)] } },
    { kind: 'savedmeal', id: 'meal-1', updatedAt: 1, data: { id: 'meal-1', name: 'Usual breakfast', foods: [oats('o3', 1)] } },
    { kind: 'settings', id: 'main', updatedAt: 1, data: { units: 'kg', look: 'light', restSeconds: 120, name: 'Sam', goals: { protein: 150, carbs: 250, fat: 70 } } },
  ], 'own-exercise');
  await page.getByLabel('Name', { exact: true }).fill('Blue Leg Press');
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), button('Add a photo').tap()]);
  await chooser.setFiles(PHOTO);
  await page.getByAltText('Your photo', { exact: true }).waitFor();
  await button('Save exercise').tap();
  await page.getByText('Blue Leg Press').first().waitFor();
  await page.goto(`${server.app}/profile`);
  const [file] = await Promise.all([page.waitForEvent('download'), button('Save a backup file').or(page.getByRole('button', { name: /^Save a backup file/ })).first().tap()]);
  const text = await (await file.createReadStream()).toArray();
  writeFileSync(new URL('fixtures/backup.json', import.meta.url), Buffer.concat(text));
  ok('made the backup', true);
});
