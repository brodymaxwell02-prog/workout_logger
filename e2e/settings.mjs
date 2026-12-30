import { run, title } from './lib.mjs';

await run('settings', async ({ server, phone, ok }) => {
  const ctx = await phone();
  let page = await ctx.newPage();
  await page.goto(`${server.app}/`);
  await page.getByRole('heading', { level: 1, name: /^Good / }).waitFor();
  const app = await (await page.request.get(`${server.app}/manifest.webmanifest`)).json();
  const icon = await page.locator('meta[name=apple-mobile-web-app-title]').getAttribute('content');
  ok('goes by its name, and a short one under the icon', app.name === 'The Maine Fitness App' && (await page.title()).endsWith('| The Maine Fitness App') && app.short_name === 'Maine Fitness' && icon === 'Maine Fitness', `${app.name} ${await page.title()} ${icon}`);
  ok('opens on Home with today marked', (await page.getByText('This week').count()) === 1);

  for (const t of ['Workouts', 'Routines', 'Meals', 'Progress', 'Profile']) {
    await page.getByRole('link', { name: t, exact: true }).click();
    await title(page, t);
    const there = await page.waitForFunction((n) => location.pathname.endsWith(`/${n.toLowerCase()}`) && document.title.startsWith(n), t).then(() => true, () => false);
    ok(`${t} opens from the bar`, there, `${page.url()} ${await page.title()}`);
    ok(`${t} is marked as the current tab`, (await page.locator('[aria-current=page]').innerText()).trim() === t);
  }

  await page.getByRole('button', { name: 'Sunday' }).tap();
  await page.getByRole('button', { name: 'Light' }).tap();
  await page.close();
  page = await ctx.newPage();
  await page.goto(`${server.app}/profile`);
  await title(page, 'Profile');
  const on = (name) => page.getByRole('button', { name }).getAttribute('aria-pressed');
  ok('changes hold after closing right away', (await on('Light')) === 'true' && (await on('Sunday')) === 'true' && (await on('Dark')) === 'false');
  ok('the whole page turns light', (await page.evaluate(() => getComputedStyle(document.body).backgroundColor)) === 'rgb(242, 243, 240)');
  await page.goto(`${server.app}/`);
  await page.getByText('This week').waitFor();
  const letters = await page.getByText(/^[SMTWF]$/).allInnerTexts();
  ok('the week starts on Sunday', letters.join('') === 'SMTWTFS', letters.join(''));

  await page.goto(`${server.app}/profile`);
  await title(page, 'Profile');
  const row = await page.getByRole('link', { name: 'Terms of use' }).evaluate((a) => {
    const text = [...a.querySelectorAll('*')].find((e) => e.textContent === 'Terms of use' && !e.children.length).getBoundingClientRect();
    const arrow = a.querySelector('svg').getBoundingClientRect();
    return { side: arrow.left > text.right, level: Math.abs(arrow.top + arrow.height / 2 - text.top - text.height / 2) < 3, tall: a.getBoundingClientRect().height >= 60 };
  });
  ok('rows keep their arrow at the right', row.side && row.level && row.tall, JSON.stringify(row));
  await page.goto(`${server.app}/`);
  await page.getByText('This week').waitFor();
  const gap = await page.evaluate(() => {
    const img = document.querySelector('img').parentElement.getBoundingClientRect();
    return Math.abs(img.width / img.height - 940 / 518);
  });
  ok('the banner picture has its own shape, with no gap', gap < 0.05, String(gap));

  // Keyboard only.
  await page.getByRole('link', { name: 'Profile', exact: true }).focus();
  await page.keyboard.press('Enter');
  await title(page, 'Profile');
  await page.evaluate(() => (window.stay = 1));
  await page.getByRole('link', { name: 'Terms of use' }).focus();
  await page.keyboard.press('Enter');
  await title(page, 'Terms of use');
  await page.goBack();
  await title(page, 'Profile');
  ok('links work with a keyboard without reloading the app', (await page.evaluate(() => window.stay)) === 1);
  await page.getByRole('link', { name: 'Home', exact: true }).click();
  await page.getByRole('link', { name: 'Profile', exact: true }).focus();
  await page.keyboard.press('Enter');
  await title(page, 'Profile');
  await page.getByRole('button', { name: 'Dark' }).focus();
  await page.keyboard.press('Space');
  ok('works with a keyboard', (await on('Dark')) === 'true');
  await page.getByRole('button', { name: 'Dark' }).focus();
  await page.keyboard.press('Tab');
  ok('shows where the keyboard is', (await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle)) === 'solid');

  // A wrong address.
  await page.goto(`${server.app}/nope`);
  await title(page, 'Page not found');
  await page.getByRole('button', { name: 'Go to Home' }).click();
  await page.getByRole('heading', { level: 1, name: /^Good / }).waitFor();
  ok('a wrong address leads back Home', true);
  await ctx.close();

  // Left open overnight.
  const night = await phone({ serviceWorkers: 'block' });
  page = await night.newPage();
  await page.clock.setFixedTime(new Date('2026-12-29T21:00:00'));
  await page.goto(`${server.app}/`);
  await title(page, 'Good evening');
  await page.clock.setFixedTime(new Date('2026-12-30T07:00:00'));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await title(page, 'Good morning');
  ok('the date is right after a night in the background', await page.getByText('Wednesday, December 30').isVisible());
  await night.close();

  // Storage switched off.
  const off = await phone();
  await off.addInitScript(() => {
    const open = IDBFactory.prototype.open;
    IDBFactory.prototype.open = function (...a) { if (window.allow) return open.apply(this, a); throw new DOMException('no', 'SecurityError'); };
  });
  page = await off.newPage();
  await page.goto(`${server.app}/profile`);
  await title(page, 'The app cannot save on this device');
  ok('blocked storage says so and shows nothing to tap but Try again', (await page.getByRole('button').count()) === 1 && (await page.getByRole('link').count()) === 0);
  await page.evaluate(() => (window.allow = true));
  await page.getByRole('button', { name: 'Try again' }).click();
  await title(page, 'Profile');
  ok('Try again opens the app once storage works', true);
  await off.close();

  // A failed save.
  const full = await phone();
  page = await full.newPage();
  await page.goto(`${server.app}/profile`);
  await title(page, 'Profile');
  await page.evaluate(() => { IDBObjectStore.prototype.put = () => { throw new DOMException('full', 'QuotaExceededError'); }; });
  await page.getByRole('button', { name: 'Light' }).click();
  await page.getByText('That did not save. Try again.').waitFor();
  ok('a failed save goes back and says so', (await on('Dark')) === 'true');
  await full.close();
});
