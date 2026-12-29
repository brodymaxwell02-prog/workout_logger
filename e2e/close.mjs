import { run, title } from './lib.mjs';

// Changes two things, closes the app at once, and looks at what was saved. Many times, because it is a race.
await run('close', async ({ server, phone, ok, engine }) => {
  // Safari's storage answers each save before taking the next, so it gets a tenth of a second.
  // That is still quicker than anyone can tap and then swipe the app away.
  const wait = engine === 'webkit' ? 100 : 0;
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
      if (wait) await page.waitForTimeout(wait);
      await page.close();
      const again = await ctx.newPage();
      await again.goto(`${server.app}/profile`);
      await title(again, 'Profile');
      const got = await again.locator('[aria-pressed=true]').allInnerTexts();
      if (got.join() !== want.join()) lost.push(`${n}.${i} wanted ${want} got ${got}`);
      await again.close();
    }
    await ctx.close();
  };
  await Promise.all([1, 2, 3, 4].map(one));
  ok(`nothing is lost in 24 tries of changing two things and closing ${wait} ms later`, !lost.length, lost.join('; '));
});
