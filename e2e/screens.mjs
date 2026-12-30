import { mkdirSync } from 'node:fs';
import { past, run, seed, title, until } from './lib.mjs';

const PAGES = ['', 'workouts', 'routines', 'meals', 'progress', 'profile', 'legal/privacy', 'legal/terms', 'legal/health', 'legal/credits', 'nope', 'workout', 'exercises', 'exercise?id=benchpress', 'exercise?id=nope', 'own-exercise', 'routine', 'routine?id=ppl-1', 'history?id=w0', 'history?id=nope', 'records', 'edit-workout?id=w0', 'add-food?slot=lunch', 'own-food', 'edit-profile'];
const name = (p) => p.replace(/[/?=]/g, '-') || 'home';
const NOW = Date.now();
const set = (id, weight, done, more = {}) => ({ id, type: 'normal', weight, unit: 'lb', kg: null, reps: 12, done, doneAt: done ? NOW : null, touched: done, ...more });
const going = {
  id: 'going', name: 'Push Day with a rather long name', routine: 'ppl-1', start: NOW - 9e5, end: null, note: '', rest: { end: NOW + 5e6, length: 6000 },
  exercises: [
    { id: 'a', exercise: 'inclinedumbbellpress', name: 'Incline Dumbbell Press', hold: false, note: 'Slow on the way down', group: 'g', goal: { sets: 3, reps: 10 }, sets: [set('a1', 222.5, true, { type: 'warmup' }), set('a2', 222.5, true), set('a3', 222.5, false)] },
    { id: 'b', exercise: 'plank', name: 'Plank', hold: true, note: null, group: 'g', goal: null, sets: [set('b1', null, false)] },
  ],
};
// Two years of training, so long lists and big numbers are on screen.
const HISTORY = Array.from({ length: 200 }, (_, i) => past(`w${i}`, i * 3, [['inclinedumbbellpress', 'Incline Dumbbell Press', [[45, 12, 'warmup'], [1222.5, 100], [225, 8, 'drop']]], ['pullup', 'Pull-up', [[null, 12]]]], { note: 'Felt strong today' }));
// A full day of food with long names, a week behind it, and goals already passed.
const day = (ago) => { const d = new Date(); d.setDate(d.getDate() - ago); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-'); };
const food = (id, name, amount) => ({ id, name, per: [380.5, 13.25, 68, 7], units: [['cup, not packed', 80], ['g', 1], ['oz', 28.35]], unit: 0, amount });
const MEALS = [0, 1, 2, 3].flatMap((ago) => ['breakfast', 'lunch', 'snacks'].map((slot) => ({ kind: 'meal', id: `${day(ago)} ${slot}`, updatedAt: NOW, data: { day: day(ago), slot, foods: [food('1', 'Chicken or turkey, noodles, vegetables excluding carrots, cream sauce', 12.5), food('2', 'Oatmeal', 1)] } })));
const FULL = [...MEALS, { kind: 'food', id: 'food-1', updatedAt: NOW, data: { id: 'food-1', name: 'Protein bar with a rather long name on the label', label: [210, 20, 22, 7], serving: null } }, ...HISTORY, { kind: 'active', id: 'now', updatedAt: NOW, data: going }];
const shots = process.env.SHOTS;
if (shots) mkdirSync(shots, { recursive: true });

await run('screens', async ({ server, phone, ok, checkAxe }) => {
  const check = async (look, full) => {
    const ctx = await phone({ serviceWorkers: 'block' });
    const page = await ctx.newPage();
    await page.goto(`${server.app}/profile`);
    await title(page, 'Profile');
    if (look === 'light') await page.getByRole('button', { name: 'Light' }).click();
    // Everything is checked empty, and the screens that change are also checked with a lot in them.
    const again = ['', 'workouts', 'routines', 'workout', 'exercise?id=inclinedumbbellpress', 'history?id=w0', 'progress', 'records', 'edit-workout?id=w0', 'profile', 'edit-profile', 'meals', 'add-food?slot=lunch'];
    if (full) await seed(page, server.app, [...FULL, { kind: 'settings', id: 'main', updatedAt: NOW, data: { look, goals: { protein: 180, carbs: 260, fat: 75 }, name: 'Alexandria Montgomery-Smythe J' } }]);
    for (const p of full ? again : PAGES) {
      await page.goto(`${server.app}/${p}`);
      await page.getByRole('heading', { level: 1 }).waitFor();
      const issues = await checkAxe(page);
      ok(`${look} /${p}${full ? ' in use' : ''} is accessible`, !issues, issues);
      for (const width of [320, 390, 1200]) {
        await page.setViewportSize({ width, height: width === 320 ? 568 : 844 });
        const measure = () => page.evaluate(() => {
          const seen = [...document.querySelectorAll('button,[role=button],[role=link],a')].filter((e) => e.checkVisibility());
          return {
            wide: document.documentElement.scrollWidth > innerWidth || [...document.querySelectorAll('main *,[role=main] *')].some((e) => {
              if (!e.checkVisibility() || e.getBoundingClientRect().right <= innerWidth + 1) return false;
              // A row of choices that scrolls sideways may reach past the edge.
              for (let up = e.parentElement; up; up = up.parentElement) if (getComputedStyle(up).overflowX === 'auto' && up.scrollWidth > up.clientWidth) return false;
              return true;
            }),
            // Scrolled to the end, the last line must be above the bar at the bottom.
            hidden: (() => {
              const area = [...document.querySelectorAll('main [tabindex="0"],[role=main] [tabindex="0"],[role=main][tabindex="0"]')].find((e) => getComputedStyle(e).overflowY === 'auto');
              if (!area) return 'nothing scrolls';
              area.scrollTop = 1e6;
              const floor = document.querySelector('[role=navigation],nav')?.getBoundingClientRect().top ?? innerHeight;
              const box = area.getBoundingClientRect();
              const over = Math.max(box.bottom - floor, area.lastElementChild.getBoundingClientRect().bottom - box.bottom);
              area.scrollTop = 0;
              return over > 1 ? over : 0;
            })(),
            small: seen.filter((e) => { const b = e.getBoundingClientRect(); return b.width < 44 || b.height < 44; }).map((e) => e.innerText),
          };
        });
        // Charts measure themselves just after a change of size, which takes a slow computer a moment.
        let r;
        const fits = await until(async () => { await page.waitForTimeout(120); r = await measure(); return !r.wide && !r.small.length && !r.hidden; }, 14);
        ok(`${look} /${p}${full ? ' in use' : ''} fits at ${width}`, fits, JSON.stringify(r));
        if (shots && (width === 390 || p === '' || p === 'profile' || full)) await page.screenshot({ path: `${shots}/${look}-${name(p)}${full ? '-full' : ''}-${width}.png` });
      }
      await page.setViewportSize({ width: 390, height: 844 });
    }
    if (!full) return ctx.close();
    if (look === 'dark') {
      await page.goto(`${server.app}/profile`);
      await page.getByRole('button', { name: 'Delete all my data' }).click();
      await page.getByRole('dialog').waitFor();
      const issues = await checkAxe(page);
      ok('the delete question is accessible', !issues, issues);
      if (shots) await page.screenshot({ path: `${shots}/dark-delete-390.png` });
    }
    // Panels on top of the workout.
    for (const [what, open] of [['the exercise menu', 'Options for Plank'], ['the set menu', 'Incline Dumbbell Press, set 1, options'], ['the library on top', 'Add exercises'], ['the finish panel', 'Finish']]) {
      await page.goto(`${server.app}/workout`);
      await page.getByRole('button', { name: open, exact: true }).click();
      await page.getByRole('dialog').waitFor();
      const issues = await checkAxe(page);
      ok(`${look} ${what} is accessible`, !issues, issues);
      if (shots) await page.screenshot({ path: `${shots}/${look}-${open.replace(/\W+/g, '-')}-390.png` });
    }
    await ctx.close();
  };
  await Promise.all([check('dark', false), check('light', false), check('dark', true), check('light', true)]);
});
