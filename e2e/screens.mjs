import { mkdirSync } from 'node:fs';
import { run, title } from './lib.mjs';

const PAGES = ['', 'workouts', 'routines', 'meals', 'progress', 'profile', 'legal/privacy', 'legal/terms', 'legal/health', 'legal/credits', 'nope'];
const shots = process.env.SHOTS;
if (shots) mkdirSync(shots, { recursive: true });

await run('screens', async ({ server, phone, ok, checkAxe }) => {
  const check = async (look) => {
    const ctx = await phone({ serviceWorkers: 'block' });
    const page = await ctx.newPage();
    await page.goto(`${server.app}/profile`);
    await title(page, 'Profile');
    if (look === 'light') await page.getByRole('button', { name: 'Light' }).click();
    for (const p of PAGES) {
      await page.goto(`${server.app}/${p}`);
      await page.getByRole('heading', { level: 1 }).waitFor();
      const issues = await checkAxe(page);
      ok(`${look} /${p} is accessible`, !issues, issues);
      for (const width of [320, 390, 1200]) {
        await page.setViewportSize({ width, height: width === 320 ? 568 : 844 });
        const r = await page.evaluate(() => {
          const seen = [...document.querySelectorAll('button,[role=button],[role=link],a')].filter((e) => e.checkVisibility());
          return {
            wide: document.documentElement.scrollWidth > innerWidth || [...document.querySelectorAll('main *,[role=main] *')].some((e) => e.checkVisibility() && e.getBoundingClientRect().right > innerWidth + 1),
            small: seen.filter((e) => { const b = e.getBoundingClientRect(); return b.width < 44 || b.height < 44; }).map((e) => e.innerText),
          };
        });
        ok(`${look} /${p} fits at ${width}`, !r.wide && !r.small.length, JSON.stringify(r));
        if (shots && (width === 390 || p === '' || p === 'profile')) await page.screenshot({ path: `${shots}/${look}-${p.replace('/', '-') || 'home'}-${width}.png` });
      }
      await page.setViewportSize({ width: 390, height: 844 });
    }
    if (look === 'dark') {
      await page.goto(`${server.app}/profile`);
      await page.getByRole('button', { name: 'Delete all my data' }).click();
      await page.getByRole('dialog').waitFor();
      const issues = await checkAxe(page);
      ok('the delete question is accessible', !issues, issues);
      if (shots) await page.screenshot({ path: `${shots}/dark-delete-390.png` });
    }
    await ctx.close();
  };
  await Promise.all([check('dark'), check('light')]);
});
