import { run, saved, seed, past, title, until } from './lib.mjs';

await run('gym', async ({ server, phone, ok }) => {
  // No signal, and the phone closes the app halfway.
  const ctx = await phone();
  let page = await ctx.newPage();
  const button = (name) => page.getByRole('button', { name, exact: true });
  const check = (name) => page.getByRole('checkbox', { name: `${name}, done` });
  const active = async () => (await saved(page, 'active'))[0];
  await page.goto(`${server.app}/`);
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  server.down = true;
  await button('Start Push Day').tap();
  await title(page, 'Push Day');
  await page.getByLabel('Bench Press, set 1, weight in lb').fill('100');
  await check('Bench Press, set 1').tap();
  await page.close();
  page = await ctx.newPage();
  await page.goto(`${server.app}/`);
  await button('Resume workout').waitFor();
  ok('closing the app right after a check keeps the workout', (await active()).exercises[0].sets[0].done);
  ok('the rest timer is still running', /Rest 1:[123]\d/.test(await page.getByRole('button', { name: /^Push Day/ }).innerText()), await page.getByRole('button', { name: /^Push Day/ }).innerText());
  await button('Resume workout').tap();
  await title(page, 'Push Day');
  ok('opens where it was', (await check('Bench Press, set 1').getAttribute('aria-checked')) === 'true' && (await page.getByLabel('Bench Press, set 2, weight in lb').inputValue()) === '100');
  await button('Add exercises').tap();
  await page.getByLabel('Search exercises').fill('plank');
  await page.getByRole('button', { name: /^Plank/ }).first().tap();
  await button('Add 1 exercise').tap();
  await page.getByRole('link', { name: /^Bench Press/ }).tap();
  await page.getByText('How to do it').waitFor();
  ok('the library and instructions work with no connection', true);
  await page.goBack();
  await button('Finish').tap();
  await button('Finish workout').tap();
  await button('Repeat this workout').waitFor();
  await page.reload();
  await button('Repeat this workout').waitFor();
  ok('a whole workout works with no connection', (await saved(page, 'workout')).length === 1 && !(await active()));
  server.down = false;
  await ctx.close();

  // The rest ends, on another screen, and after a long time away.
  const clock = await phone({ serviceWorkers: 'block' });
  page = await clock.newPage();
  await page.clock.install({ time: new Date('2026-12-29T18:00:00') });
  await page.goto(`${server.app}/`);
  await button('Start Push Day').tap();
  await page.getByLabel('Bench Press, set 1, weight in lb').fill('100');
  await check('Bench Press, set 1').tap();
  await button('Skip rest').waitFor();
  await button('Keep it going and look around').tap();
  // Real time keeps passing as well, so this goes by what the app's clock says, in small steps near the end.
  const { end } = (await active()).rest;
  const left = async () => end - (await page.evaluate(() => Date.now()));
  const over = page.getByText('Rest is over. Next set.');
  await page.clock.runFor(Math.max(0, (await left()) - 8000));
  ok('the rest is still going before its time', (await over.count()) === 0 && (await left()) > 0, String(await left()));
  await until(async () => { if (await over.count()) return true; await page.clock.runFor(500); return (await over.count()) > 0; });
  ok('says when the rest is over, on any screen', (await over.isVisible()) && (await left()) <= 0 && (await until(async () => (await active()).rest === null)), String(await left()));
  await page.clock.fastForward(9 * 3600_000);
  await button('Resume workout').tap();
  await button('Finish').tap();
  await button('Finish workout').tap();
  await button('Repeat this workout').waitFor();
  const [w] = await saved(page, 'workout');
  ok('a workout left running overnight ends at its last set', w.end - w.start < 5 * 60_000, String((w.end - w.start) / 6e4));
  await clock.close();

  // Two tabs.
  const two = await phone({ serviceWorkers: 'block' });
  const [a, b] = [await two.newPage(), await two.newPage()];
  await a.goto(`${server.app}/`);
  await b.goto(`${server.app}/`);
  await b.getByRole('button', { name: 'Start Push Day' }).waitFor();
  await a.getByRole('button', { name: 'Start Push Day' }).tap();
  await title(a, 'Push Day');
  await a.getByLabel('Bench Press, set 1, weight in lb').fill('200');
  page = a;
  await until(async () => (await active()).exercises[0].sets[0].weight === 200);
  await b.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await b.getByRole('button', { name: 'Resume workout' }).tap();
  ok('another tab picks up the same workout', (await b.getByLabel('Bench Press, set 1, weight in lb').inputValue()) === '200');
  await two.close();

  // Damaged and strange records do not stop the app.
  const odd = await phone({ serviceWorkers: 'block' });
  page = await odd.newPage();
  const now = Date.now();
  await seed(page, server.app, [
    { kind: 'workout', id: 'bad', updatedAt: now, data: { half: 'a record' } },
    { kind: 'active', id: 'now', updatedAt: now, data: 'junk' },
    { kind: 'photo', id: 'benchpress', updatedAt: now, data: 'https://example.com/x.png' },
    past('w1', 1, [['gone-exercise', 'Mystery Lift', [[50, 5]]]]),
  ]);
  await page.getByText('Recent workouts').waitFor();
  await page.getByRole('link', { name: /Mystery Lift/ }).tap();
  await button('Repeat this workout').tap();
  await page.getByRole('link', { name: /Mystery Lift/ }).tap();
  await title(page, 'Mystery Lift');
  ok('damaged records are skipped, and an unknown exercise still works', true);
  await odd.close();
});
