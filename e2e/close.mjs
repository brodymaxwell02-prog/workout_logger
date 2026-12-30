import { run, title } from './lib.mjs';

// Changes two things, closes the app at once, and looks at what was saved. Many times, because it is a race.
await run('close', async ({ server, phone, ok }) => {
  const lost = [];
  const one = async (n) => {
    const ctx = await phone({ serviceWorkers: 'block' });
    for (let i = 0; i < 6; i++) {
      const page = await ctx.newPage();
      await page.goto(`${server.app}/profile`);
      await title(page, 'Profile');
      const want = i % 2 ? ['Dark', 'Monday'] : ['Light', 'Sunday'];
      await page.evaluate((names) => {
        for (const b of document.querySelectorAll('[role=button],button')) if (names.includes(b.innerText.trim())) b.click();
      }, want);
      await page.close();
      const again = await ctx.newPage();
      await again.goto(`${server.app}/profile`);
      await title(again, 'Profile');
      const got = (await again.locator('[aria-pressed=true]').allInnerTexts()).filter((t) => !['lb', '2 weeks'].includes(t));
      if (got.join() !== want.join()) lost.push(`${n}.${i} wanted ${want} got ${got}`);
      const notes = await again.evaluate(() => Object.keys(localStorage).filter((k) => k.includes('pending')));
      if (notes.length) lost.push(`${n}.${i} left ${notes.length} notes`);
      await again.close();
    }
    await ctx.close();
  };
  // The database never answers at all: the note alone has to be enough.
  const stuck = await phone({ serviceWorkers: 'block' });
  let page = await stuck.newPage();
  await page.goto(`${server.app}/profile`);
  await title(page, 'Profile');
  await page.evaluate(() => { IDBDatabase.prototype.transaction = () => { throw new DOMException('gone', 'InvalidStateError'); }; IDBFactory.prototype.open = () => Object.assign(Object.create(IDBOpenDBRequest.prototype), { addEventListener() {} }); });
  await page.getByRole('button', { name: 'Light' }).click();
  await page.close();
  page = await stuck.newPage();
  await page.goto(`${server.app}/profile`);
  await title(page, 'Profile');
  ok('a change the database never took is finished on the next opening', (await page.getByRole('button', { name: 'Light' }).getAttribute('aria-pressed')) === 'true');
  await stuck.close();

  await Promise.all([1, 2, 3, 4].map(one));
  ok('nothing is lost in 24 tries of changing two things and closing at once', !lost.length, lost.join('; '));
});
