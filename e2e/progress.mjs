import { past, run, saved, seed, title, until } from './lib.mjs';

const bench = (w, r = 8) => [['benchpress', 'Bench Press', [[w, r], [w, r]]]];

await run('progress', async ({ server, phone, ok, checkAxe }) => {
  const ctx = await phone({ serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const button = (name) => page.getByRole('button', { name, exact: true });
  const see = (text) => page.getByText(text, { exact: true }).first();
  const shows = (locator) => until(() => locator.isVisible());
  const go = (path) => page.goto(`${server.app}/${path}`);

  // Empty, then with one workout, then with history.
  await go('progress');
  await title(page, 'Progress');
  ok('says what to do when there is nothing yet', await shows(page.getByText('Finish a workout and your strength')));
  await go('records');
  ok('records say what to do when there are none', await shows(page.getByText('your bests will be here')));

  await seed(page, server.app, [past('a', 20, bench(135))], 'progress');
  await page.getByText('Do it once more to see a line.').waitFor();
  ok('one workout makes a chart without errors or odd numbers', !/NaN|Infinity|undefined/.test(await page.locator('body').innerText()));
  await button('7 days').tap();
  ok('says when a range has nothing in it', await shows(page.getByText('No workouts in this time.')));

  await seed(page, server.app, [past('b', 10, bench(145)), past('c', 1, [...bench(155), ['pullup', 'Pull-up', [[null, 9]]]])], 'progress');
  const slider = page.getByRole('slider', { name: 'Bench Press, one-rep max' });
  await slider.waitFor();
  // 155 x 8: 155 * (1 + 8 / 30) = 196.3
  ok('the chart ends at the newest workout', /196\.3 lb$/.test(await slider.getAttribute('aria-valuetext')), await slider.getAttribute('aria-valuetext'));
  ok('shows how much it changed', await shows(see('Up 25.3 lb')));
  await slider.focus();
  await page.keyboard.press('ArrowLeft');
  ok('arrow keys read other points', /183\.7 lb$/.test(await slider.getAttribute('aria-valuetext')), await slider.getAttribute('aria-valuetext'));
  await slider.scrollIntoViewIfNeeded();
  const box = await slider.boundingBox();
  await page.touchscreen.tap(box.x + 50, box.y + 60);
  ok('a tap reads the point under it', /171 lb$/.test(await slider.getAttribute('aria-valuetext')), await slider.getAttribute('aria-valuetext'));
  const top = (await slider.boundingBox()).y;
  await page.mouse.move(box.x + 100, box.y + 60);
  await page.mouse.wheel(0, 200);
  ok('the page still scrolls over a chart', await until(async () => (await slider.boundingBox()).y < top - 50));
  await button('Weight').first().tap();
  await button('Show as a list: Bench Press, weight').tap();
  const rows = await page.getByRole('list', { name: 'Bench Press, weight' }).getByRole('listitem').allInnerTexts();
  ok('the list has every number in the chart', rows.length === 3 && ['155', '145', '135'].every((w, i) => rows[i].includes(`${w} lb`)), JSON.stringify(rows));

  // The totals, the chart and the breakdown are about the same workouts.
  const total = (2 * 8 * (135 + 145 + 155)).toLocaleString('en-US');
  ok('adds up the weight in the range', await shows(see(`${total} lb`)));
  await button('30 days').tap();
  await button('Show as a list: Weight lifted by week').tap();
  const weeks = await page.getByRole('list', { name: 'Weight lifted by week' }).getByRole('listitem').allInnerTexts();
  const sum = weeks.reduce((n, t) => n + Number(t.match(/([\d,]+) lb/)[1].replace(/,/g, '')), 0);
  ok('the weeks add up to the same total', sum.toLocaleString('en-US') === total, JSON.stringify(weeks));
  const share = async (name) => (await page.getByRole('list', { name }).getByRole('listitem').allInnerTexts()).map((t) => t.replace(/\n+/g, ' '));
  ok('counts half for muscles that help', (await share('Sets by muscle')).includes('Shoulders 3 sets'), JSON.stringify(await share('Sets by muscle')));
  await button('Exercises').tap();
  ok('counts sets by exercise', JSON.stringify(await share('Sets by exercise')) === '["Bench Press 6 sets","Pull-up 1 set"]', JSON.stringify(await share('Sets by exercise')));
  await button('Pick another exercise').tap();
  await page.getByRole('dialog').getByRole('button', { name: /^Pull-up/ }).tap();
  ok('another exercise can be picked', await until(() => page.getByRole('slider', { name: 'Pull-up, reps' }).isVisible()));

  // Records, everywhere they show.
  await go('');
  ok('Home shows the latest record', await shows(page.getByRole('link', { name: /Bench Press.*155 lb x 8/s })));
  ok('history rows count records', await shows(page.getByRole('link', { name: /4 records/ }).first()));
  await go('records');
  ok('each exercise shows its best', (await page.getByRole('link', { name: /Bench Press/ }).innerText()).includes('155 lb x 8') && (await page.getByRole('link', { name: /Pull-up/ }).innerText()).includes('9 reps'));
  await go('exercise?id=benchpress');
  ok('an exercise shows its bests', await shows(page.getByText(/^Best estimated one-rep max, /).first()));
  await go('history?id=a');
  await title(page, 'Push Day');
  await button('Repeat this workout').waitFor();
  ok('the first time is not a record', !(await page.getByText(/\d records?$/).count()));

  // Changing units shows the same records.
  await go('profile');
  await button('kg').tap();
  await until(async () => (await saved(page, 'settings'))[0]?.units === 'kg');
  await go('records');
  ok('records follow the unit', await shows(page.getByText('70.3 kg x 8')));
  await go('profile');
  await button('lb').tap();
  await until(async () => (await saved(page, 'settings'))[0]?.units === 'lb');

  // A record while training, then on finishing.
  await go('');
  await button('Start an empty workout').tap();
  await button('Add exercises').tap();
  await page.getByRole('dialog').getByRole('button', { name: /^Bench Press/ }).tap();
  await button('Add 1 exercise').tap();
  const weight = page.getByLabel('Bench Press, set 1, weight in lb');
  await page.getByRole('checkbox', { name: 'Bench Press, set 1, done' }).tap();
  ok('repeating last time is not a record', !(await page.getByText(/New record/).count()));
  await page.getByRole('checkbox', { name: 'Bench Press, set 1, done' }).tap();
  await weight.fill('165');
  await page.getByRole('checkbox', { name: 'Bench Press, set 1, done' }).tap();
  ok('says so when a set is a record', await until(() => page.getByText('New record: 165 lb x 8. Heaviest weight.').isVisible()));
  await button('Finish').tap();
  await button('Finish workout').tap();
  await page.getByRole('heading', { name: '2 new records' }).waitFor();
  ok('finishing shows the new records', await shows(see('Heaviest weight, Bench Press')));
  const issues = await checkAxe(page);
  ok('the new records are accessible', !issues, issues);

  // Deleting it takes its records away everywhere.
  await button('Delete workout').tap();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete workout' }).tap();
  await until(async () => (await saved(page, 'workout')).length === 3);
  await go('records');
  ok('deleting a workout takes its records away', (await page.getByRole('link', { name: /Bench Press/ }).innerText()).includes('155 lb x 8'));
});
