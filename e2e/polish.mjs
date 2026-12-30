import { past, records, run, saved, seed, title, until } from './lib.mjs';

const DAY = 864e5;
// The smallest real picture, 1 by 1.
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const settings = (data) => ({ kind: 'settings', id: 'main', updatedAt: 1, data });
const bench = (id, days) => past(id, days, [['benchpress', 'Bench Press', [[135, 8], [135, 8]]]]);

await run('polish', async ({ server, phone, ok, checkAxe }) => {
  const parts = {
    async reminder() {
      const ctx = await phone({ hasTouch: false });
      const page = await ctx.newPage();
      const ask = page.getByText('Save a copy of your log');
      const button = (name) => page.getByRole('button', { name, exact: true });
      await seed(page, server.app, [bench('a', 20), bench('b', 1)]);
      await ask.waitFor();
      const issues = await checkAxe(page);
      ok('Home asks for a backup after two weeks, and is accessible', !issues, issues);

      await button('Start Pull Day').click();
      await title(page, 'Pull Day');
      await page.goto(`${server.app}/`);
      await button('Resume workout').waitFor();
      ok('never during a workout', (await ask.count()) === 0);
      await seed(page, server.app, [bench('c', 2)], 'workout');
      await button('Finish').click();
      await page.getByRole('dialog').getByRole('button', { name: 'Discard workout' }).click();
      await page.getByRole('heading', { level: 1, name: /^Good / }).waitFor();
      await page.goto(`${server.app}/`);
      await ask.waitFor();

      await button('Not now').click();
      await ask.waitFor({ state: 'detached' });
      await page.reload();
      await page.getByText('This week').waitFor();
      ok('Not now stays away after reopening', (await ask.count()) === 0);
      const later = (await saved(page, 'settings'))[0].remindAfter - Date.now();
      ok('for a week', Math.abs(later - 7 * DAY) < 60_000, String(later));

      await seed(page, server.app, [settings({ backedUp: Date.now() - 15 * DAY })]);
      const [download] = await Promise.all([page.waitForEvent('download'), button('Save a backup file').click()]);
      await ask.waitFor({ state: 'detached' });
      ok('saving a backup from Home ends the reminder', /\.json$/.test(download.suggestedFilename()));
      await page.goto(`${server.app}/profile`);
      await title(page, 'Profile');
      ok('Profile says when the last backup was', await page.getByText(/^Last saved today/).isVisible());
      await seed(page, server.app, [settings({ backedUp: Date.now() - 15 * DAY })], 'profile');
      await title(page, 'Profile');
      await button('Off').click();
      await page.getByRole('link', { name: 'Home', exact: true }).click();
      await page.getByText('This week').waitFor();
      ok('the reminder can be turned off', (await ask.count()) === 0);
      await ctx.close();
    },

    async profile() {
      const ctx = await phone();
      const page = await ctx.newPage();
      const button = (name) => page.getByRole('button', { name, exact: true });
      await page.goto(`${server.app}/profile`);
      await page.getByRole('link', { name: /Add your name and photo/ }).tap();
      await title(page, 'Your profile');
      await page.getByLabel('Name').fill('  Sam  ');
      const pick = async (file) => {
        const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: /^(Add a|Change) photo$/ }).tap()]);
        await chooser.setFiles(file);
      };
      await pick({ name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('junk') });
      ok('a broken photo says so', await page.getByText('That photo could not be opened.').waitFor().then(() => true, () => false));
      await pick({ name: 'me.png', mimeType: 'image/png', buffer: PIXEL });
      await button('Change photo').waitFor();
      await button('Back').tap();
      ok('leaving asks before dropping changes', await page.getByText('Leave without saving?').waitFor().then(() => true, () => false));
      await button('Keep editing').tap();
      await page.getByRole('dialog').waitFor({ state: 'detached' });
      await button('Save').tap();
      await page.getByRole('link', { name: /Sam/ }).waitFor();
      ok('the name and photo show on Profile', (await page.getByRole('link', { name: /Sam/ }).count()) === 1 && (await page.getByRole('img', { name: 'Your photo' }).count()) === 1);
      const photo = (await records(page)).find((r) => r.kind === 'photo');
      ok('the photo is saved again as a small picture', photo?.id === 'me' && photo.data.startsWith('data:image/jpeg;base64,'));
      await page.getByRole('link', { name: 'Home', exact: true }).tap();
      ok('Home greets by name', await page.getByRole('heading', { level: 1, name: /^Good \w+, Sam$/ }).waitFor().then(() => true, () => false));

      await page.goto(`${server.app}/edit-profile`);
      await title(page, 'Your profile');
      await page.getByLabel('Name').fill('');
      await button('Remove photo').tap();
      await button('Save').tap();
      await title(page, 'Profile');
      ok('both can be removed', await until(async () => !(await records(page)).some((r) => r.kind === 'photo') && (await saved(page, 'settings'))[0].name === ''));
      await ctx.close();
    },

    async flash() {
      const ctx = await phone({ serviceWorkers: 'block' });
      const page = await ctx.newPage();
      await page.goto(`${server.app}/profile`);
      await title(page, 'Profile');
      await page.getByRole('button', { name: 'Light' }).tap();
      await until(async () => (await saved(page, 'settings'))[0]?.look === 'light');
      // Every frame of an opening made slow on purpose.
      await ctx.addInitScript(() => {
        window.seen = [];
        const look = () => {
          let at = document.elementFromPoint(3, 400);
          while (at && getComputedStyle(at).backgroundColor === 'rgba(0, 0, 0, 0)') at = at.parentElement;
          if (at) window.seen.push(getComputedStyle(at).backgroundColor);
          requestAnimationFrame(look);
        };
        requestAnimationFrame(look);
      });
      await ctx.route(/_expo\/static\/js/, async (r) => { await new Promise((f) => setTimeout(f, 400)); await r.continue(); });
      const colors = async () => { await title(page, 'Profile'); await page.waitForTimeout(100); return [...new Set(await page.evaluate(() => window.seen))]; };
      await page.reload();
      let c = await colors();
      ok('the light look opens light from the first moment', c.join() === 'rgb(242, 243, 240)', c.join(' '));
      await page.getByRole('button', { name: 'Dark' }).tap();
      await until(async () => (await saved(page, 'settings'))[0]?.look === 'dark');
      await page.reload();
      c = await colors();
      ok('and the dark look opens dark', c.join() === 'rgb(11, 12, 13)', c.join(' '));
      await ctx.close();
    },

    async routines() {
      const ctx = await phone();
      const page = await ctx.newPage();
      const button = (name) => page.getByRole('button', { name, exact: true });
      await seed(page, server.app, [{ kind: 'routine', id: 'ppl-1', updatedAt: 1, data: { id: 'ppl-1', removed: true } }, { kind: 'routine', id: 'ppl-2', updatedAt: 1, data: { id: 'ppl-2', removed: true } }], 'routines');
      await title(page, 'Routines');
      ok('removed ready-made routines stay away', (await page.getByRole('heading', { name: 'Pull Day' }).count()) === 0);
      await button('Bring back 2 ready-made routines').tap();
      ok('and can be brought back', await page.getByRole('heading', { name: 'Pull Day' }).waitFor().then(() => true, () => false) && (await page.getByRole('button', { name: /Bring back/ }).count()) === 0);
      await page.reload();
      await title(page, 'Routines');
      ok('for good', (await page.getByRole('heading', { name: 'Push Day' }).count()) === 1);
      await ctx.close();
    },

    async copying() {
      const ctx = await phone();
      const page = await ctx.newPage();
      const button = (name) => page.getByRole('button', { name, exact: true });
      const d = new Date(Date.now());
      const key = (x) => [x.getFullYear(), x.getMonth() + 1, x.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
      const today = key(d);
      d.setDate(d.getDate() - 1);
      const oats = (id) => ({ id, name: 'Oatmeal', per: [150, 5, 27, 3], units: [['g', 1]], unit: 0, amount: 100 });
      const meal = (day, foods) => ({ kind: 'meal', id: `${day} lunch`, updatedAt: 1, data: { day, slot: 'lunch', foods } });
      await seed(page, server.app, [meal(key(d), [oats('a'), oats('b')]), meal(today, [oats('mine')])], 'meals');
      await title(page, 'Meals');
      const lunch = async () => (await saved(page, 'meal')).find((m) => m.day === today)?.foods.map((f) => f.id) ?? [];
      await button('Options for lunch').tap();
      await button('Copy from the day before').tap();
      await until(async () => (await lunch()).length === 3);
      await page.getByText('2 foods copied to lunch.').waitFor();
      await button('Undo').tap();
      ok('copying a meal can be undone, and leaves what was there', await until(async () => (await lunch()).join() === 'mine'), String(await lunch()));
      await ctx.close();
    },

    async mouse() {
      const ctx = await phone({ hasTouch: false });
      const page = await ctx.newPage();
      // A set that starts with last time's numbers, so one click is enough to check it.
      // Not part of the routine, so Push Day is still next.
      const other = bench('a', 5);
      await seed(page, server.app, [{ ...other, data: { ...other.data, routine: null } }]);
      await page.getByRole('button', { name: 'Start Push Day' }).click();
      const check = page.getByRole('checkbox', { name: 'Bench Press, set 1, done' });
      await check.waitFor();
      const b = await check.boundingBox();
      let [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
      const drag = async (to) => { await page.mouse.move(x, y); await page.mouse.down(); for (let i = 1; i <= 5; i++) await page.mouse.move(x + (to * i) / 5, y); await page.mouse.up(); await page.waitForTimeout(250); };
      for (const to of [-20, -50, -80]) {
        await drag(to);
        ok(`dragging a set ${-to} points with a mouse does not check it`, (await check.getAttribute('aria-checked')) === 'false');
      }
      const menu = await page.getByRole('button', { name: 'Bench Press, set 2, options' }).boundingBox();
      [x, y] = [menu.x + menu.width / 2, menu.y + menu.height / 2];
      await drag(-20);
      ok('or open its menu', (await page.getByRole('dialog').count()) === 0);
      await check.focus();
      await page.keyboard.press('Space');
      ok('and a key still works right after', (await check.getAttribute('aria-checked')) === 'true');
      await check.click();
      ok('and so does a click', (await check.getAttribute('aria-checked')) === 'false');
      await ctx.close();
    },

    async tabs() {
      const ctx = await phone();
      const [one, two] = [await ctx.newPage(), await ctx.newPage()];
      for (const p of [one, two]) { await p.goto(`${server.app}/profile`); await title(p, 'Profile'); }
      await one.getByRole('button', { name: 'kg', exact: true }).tap();
      const kg = two.getByRole('button', { name: 'kg', exact: true });
      ok('another open tab follows at once', await until(async () => (await kg.getAttribute('aria-pressed')) === 'true'));
      // Many quick changes in both. The same setting changed twice in one moment may end either way, but the tabs must agree.
      await Promise.all([...Array(6)].map((_, i) => (i % 2 ? one : two).getByRole('button', { name: i % 4 < 2 ? 'Light' : 'Sunday' }).tap()));
      const state = (p) => p.evaluate(() => [...document.querySelectorAll('[aria-pressed]')].map((e) => e.innerText + e.getAttribute('aria-pressed')).join());
      ok('and both end up the same', await until(async () => (await state(one)) === (await state(two)) && /Lighttrue/.test(await state(one))), `${await state(one)}\n     ${await state(two)}`);
      await ctx.close();
    },
  };
  // Two at a time.
  const list = Object.entries(parts);
  const lane = async () => {
    for (let next = list.shift(); next; next = list.shift()) await next[1]().catch((e) => ok(`${next[0]} ran to the end`, false, e.stack.slice(0, 900)));
  };
  await Promise.all([lane(), lane()]);
});
