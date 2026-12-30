import { readFileSync } from 'node:fs';
import { records, run, title } from './lib.mjs';

await run('data', async ({ server, phone, ok, engine }) => {
  // A computer first, where the backup is a plain download.
  const ctx = await phone({ hasTouch: false });
  const page = await ctx.newPage();
  const on = (name) => page.getByRole('button', { name }).getAttribute('aria-pressed');
  await page.goto(`${server.app}/profile`);
  await title(page, 'Profile');
  await page.getByRole('button', { name: 'Light' }).click();
  await page.waitForFunction(() => document.documentElement.style.colorScheme === 'light');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Save a backup file/ }).click()]);
  const path = await download.path();
  const file = JSON.parse(readFileSync(path, 'utf8'));
  ok('saves a backup with everything in it', /^maine-fitness-\d{4}-\d\d-\d\d\.json$/.test(download.suggestedFilename()) && file.records[0]?.data.look === 'light');

  await page.getByRole('button', { name: 'Dark' }).click();
  const pick = async (what) => {
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: /Restore from a backup/ }).click()]);
    await chooser.setFiles(what);
    await page.getByRole('dialog').waitFor();
  };
  await pick(path);
  ok('asks before replacing', (await on('Dark').catch(() => 'true')) === 'true' && (await page.getByText('Replace everything with this backup?').isVisible()));
  await page.getByRole('button', { name: 'Keep what I have' }).click();
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  ok('keeps what is there if you say no', (await on('Dark')) === 'true');
  await pick(path);
  await page.getByRole('button', { name: 'Replace with the backup' }).click();
  await page.getByText('Backup restored.').waitFor();
  ok('restores the backup', (await on('Light')) === 'true');

  for (const [what, text] of [['a photo', 'junk'], ['a damaged file', JSON.stringify({ ...file, records: [{}] })], ['a newer file', JSON.stringify({ ...file, version: 9 })]]) {
    await pick({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(text) });
    await page.getByRole('button', { name: 'Replace with the backup' }).click();
    await page.getByText(/not a backup file from The Maine Fitness App|damaged|newer version/).waitFor();
    ok(`refuses ${what} and changes nothing`, (await on('Light')) === 'true' && (await records(page)).length === 1);
    await page.getByText(/not a backup file from The Maine Fitness App|damaged|newer version/).waitFor({ state: 'detached' });
  }

  await page.getByRole('button', { name: 'Delete all my data' }).click();
  await page.getByRole('dialog').waitFor();
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  ok('Escape backs out of deleting', (await records(page)).length === 1);
  await page.getByRole('button', { name: 'Delete all my data' }).click();
  await page.getByRole('button', { name: 'Delete everything for good' }).click();
  await page.getByText('Everything is deleted.').waitFor();
  ok('deleting leaves nothing in the database', (await records(page)).length === 0 && (await page.evaluate(() => localStorage.length)) === 0 && (await on('Dark')) === 'true');
  await page.reload();
  await title(page, 'Profile');
  ok('still empty after reopening', (await records(page)).length === 0);

  for (const [slug, name] of [['privacy', 'Privacy policy'], ['terms', 'Terms of use'], ['health', 'Health notice'], ['credits', 'Credits and licenses']]) {
    await page.getByRole('link', { name }).click();
    await title(page, name);
    await page.getByRole('button', { name: 'Back' }).click();
    await title(page, 'Profile');
    await page.goto(`${server.app}/legal/${slug}`);
    await title(page, name);
    await page.getByRole('button', { name: 'Back' }).click();
    await title(page, 'Profile');
    ok(`${name} opens from Profile and by its own address, and goes back`, true);
  }
  const lic = await (await page.request.get(`${server.app}/licenses.txt`)).text();
  ok('the license file covers the main parts', ['react\n', 'react-native-web\n', 'expo-router\n', 'zustand\n', 'Archivo'].every((n) => lic.includes(n)));
  await ctx.close();

  // On a phone the backup goes to the share sheet.
  if (engine === 'chromium') {
    const mobile = await phone({ isMobile: true });
    await mobile.addInitScript(() => {
      navigator.canShare = () => true;
      navigator.share = async (d) => { window.shared = await d.files[0].text(); if (window.cancel) throw new DOMException('no', 'AbortError'); };
    });
    const p = await mobile.newPage();
    await p.goto(`${server.app}/profile`);
    await title(p, 'Profile');
    await p.evaluate(() => (window.cancel = true));
    await p.getByRole('button', { name: /Save a backup file/ }).tap();
    await p.waitForFunction(() => window.shared);
    await p.waitForTimeout(300);
    ok('closing the share sheet does not claim a backup was made', (await p.getByText('Backup file ready.').count()) === 0);
    await p.evaluate(() => (window.cancel = false));
    await p.getByRole('button', { name: /Save a backup file/ }).tap();
    await p.getByText('Backup file ready.').waitFor();
    ok('shares the backup file on a phone', (await p.evaluate(() => JSON.parse(window.shared).app)) === 'workout-logger');
    await mobile.close();
  }
});
