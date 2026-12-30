import { run, title } from './lib.mjs';

await run('offline', async ({ server, phone, ok }) => {
  const ctx = await phone();
  let page = await ctx.newPage();
  await page.goto(`${server.app}/`);
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  ok('saves itself after one visit without asking for an update', true);

  server.down = true;
  for (const [p, name] of [['workouts', 'Workouts'], ['profile', 'Profile'], ['legal/privacy', 'Privacy policy'], ['nope', 'Page not found']]) {
    await page.close();
    page = await ctx.newPage();
    await page.goto(`${server.app}/${p}`);
    await title(page, name);
    ok(`/${p} opens with no connection`, true);
  }
  await page.goto(`${server.app}/`);
  await page.getByText('This week').waitFor();
  ok('Home opens with no connection, picture included', await page.evaluate(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0)));
  ok('the font loads with no connection', await page.evaluate(() => document.fonts.ready.then((f) => [...f].filter((x) => x.status === 'loaded').length >= 3)));
  await page.goto(`${server.app}/add-food?slot=lunch`);
  await page.getByLabel('Search foods').fill('minestrone');
  await page.getByRole('button', { name: /^Add .*minestrone/i }).first().click();
  await page.getByText(/calories so far/).waitFor();
  ok('the full food list can be searched and logged with no connection', true);
  await page.goto(`${server.app}/`);
  await page.getByRole('link', { name: 'Profile', exact: true }).click();
  await page.getByRole('button', { name: 'Light' }).click();
  await page.close();
  page = await ctx.newPage();
  await page.goto(`${server.app}/profile`);
  await title(page, 'Profile');
  ok('changes made with no connection are kept', (await page.getByRole('button', { name: 'Light' }).getAttribute('aria-pressed')) === 'true');

  // A new version arrives while the app is open.
  server.down = false;
  await page.evaluate(() => (window.stay = 1));
  const look = () => page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r.update()).catch(() => {}));
  server.edit = (file, body) => {
    if (file.endsWith('/app/sw.js')) return body.toString().replace(/VERSION = '\w+'/, "VERSION = 'broken'");
    if (file.endsWith('/app/index.html')) return `${body}<!-- half updated -->`;
  };
  await page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r.addEventListener('updatefound', () => {
    const worker = r.installing;
    worker.addEventListener('statechange', () => (window.ended = worker.state));
  })));
  await look();
  await page.waitForFunction(() => window.ended, null, { timeout: 30_000 });
  const half = await page.evaluate(async () => ({ ended: window.ended, copies: await caches.keys() }));
  ok('a half-updated website is not saved and leaves nothing behind', half.ended === 'redundant' && half.copies.length === 1 && !half.copies[0].includes('broken') && (await page.getByText('Update ready').count()) === 0, JSON.stringify(half));
  server.edit = (file, body) => (file.endsWith('/app/sw.js') ? body.toString().replace(/VERSION = '\w+'/, "VERSION = 'next'") : undefined);
  await look();
  await page.getByText('Update ready').waitFor();
  ok('a new version is offered and does not reload by itself', (await page.evaluate(() => window.stay)) === 1);
  await Promise.all([page.waitForEvent('load'), page.getByRole('button', { name: 'Update now' }).click()]);
  await title(page, 'Profile');
  const after = { offered: await page.getByText('Update ready').count(), copies: await page.evaluate(() => caches.keys().then((k) => k.join())) };
  ok('tapping Update moves to it, once', !after.offered && after.copies === 'workout-logger-next', JSON.stringify(after));
  ok('settings survive the update', (await page.getByRole('button', { name: 'Light' }).getAttribute('aria-pressed')) === 'true');

  await page.goto(`${server.origin}/workout_logger/`);
  await page.waitForURL(/mockup/);
  ok('the mockup is left alone', await page.evaluate(() => !navigator.serviceWorker.controller));
  await ctx.close();

  // Installing.
  const said = async (options, script) => {
    const c = await phone({ serviceWorkers: 'block', ...options });
    if (script) await c.addInitScript(script);
    const p = await c.newPage();
    await p.goto(`${server.app}/`);
    await p.getByText('This week').waitFor();
    const text = await p.locator('body').innerText();
    await c.close();
    return text;
  };
  const iPhone = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1' };
  ok('an iPhone is told to use Share', (await said(iPhone)).includes('Tap the Share button'));
  ok('other phones are told to use the menu', (await said({})).includes('Open your browser menu'));
  ok('the installed app does not ask', !(await said(iPhone, () => Object.defineProperty(navigator, 'standalone', { value: true }))).includes('home screen'));
  const m = await (await fetch(`${server.app}/manifest.webmanifest`)).json();
  const icons = await Promise.all(m.icons.map((i) => fetch(new URL(i.src, `${server.app}/`)).then((r) => r.status)));
  ok('the install details and icons are there', m.display === 'standalone' && icons.every((s) => s === 200));
});
