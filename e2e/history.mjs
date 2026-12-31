import { past, run, saved, seed, title, until } from './lib.mjs';

const at = (daysAgo, h, m = 0) => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - daysAgo, h, m).getTime(); };
const lift = (w, r = 8) => [['benchpress', 'Bench Press', [[w, r], [w, r]]]];
const make = (id, start, sets, name) => { const r = past(id, 0, sets); return { ...r, data: { ...r.data, name, start, end: start + 45 * 6e4 } }; };
const day = (t) => new Date(t).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

await run('history', async ({ server, phone, ok, checkAxe }) => {
  const ctx = await phone({ serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const button = (name) => page.getByRole('button', { name, exact: true });
  const shows = (locator) => until(() => locator.isVisible());
  const go = (path) => page.goto(`${server.app}/${path}`);
  const stored = async (id) => (await saved(page, 'workout')).find((w) => w.id === id);

  // Two on one day, one two days before that. All are in the past, whatever time the test runs.
  await seed(page, server.app, [make('one', at(3, 9), lift(135), 'Push Day'), make('two', at(1, 9), lift(145), 'Push Day'), make('three', at(1, 17), [['pullup', 'Pull-up', [[null, 8]]]], 'Pull Day')], 'workouts');
  await title(page, 'Workouts');
  // The days may be in last month, and the calendar stays at the month it was at. So this starts at the last one.
  const find = async (t) => {
    const found = page.getByRole('button', { name: new RegExp(`^${day(t)}`) });
    await page.getByRole('group', { name: 'Calendar' }).waitFor();
    while (await button('Next month').isEnabled()) await button('Next month').tap();
    for (let i = 0; i < 2 && !(await found.count()); i++) await button('Previous month').tap();
    return found;
  };
  await button('Next month').waitFor();
  ok('the next month cannot be opened', await button('Next month').isDisabled());
  await (await find(at(3, 9))).tap();
  await title(page, 'Push Day');
  ok('tapping a trained day opens its workout', page.url().includes('id=one'), page.url());
  await page.goBack();
  await (await find(at(1, 9))).tap();
  await page.getByRole('dialog').getByRole('button', { name: /^Pull Day, 5:00/ }).tap();
  await title(page, 'Pull Day');
  ok('a day with two workouts lets you pick', page.url().includes('id=three'), page.url());

  // Change everything about one.
  await go('history?id=two');
  await button('Edit workout').tap();
  await title(page, 'Edit workout');
  const issues = await checkAxe(page);
  ok('the editor is accessible', !issues, issues);
  ok('it has no checks to tap', !(await page.getByRole('checkbox').count()));
  await page.getByLabel('Name', { exact: true }).fill('Heavy Push');
  await page.getByLabel('Hour it started').fill('12');
  await page.getByLabel('Minute it started').fill('05');
  await button('AM').tap();
  await page.getByLabel('Length in minutes').fill('70');
  await page.getByLabel('Bench Press, set 1, weight in lb').fill('150');
  await button('Add set to Bench Press').tap();
  await page.getByLabel('Bench Press, set 3, reps').fill('');
  await button('Save changes').tap();
  ok('says when a set is missing a number', await shows(page.getByRole('alert').getByText('A set of Bench Press is missing a number.')));
  ok('and saves nothing yet', (await stored('two')).name === 'Push Day');
  await page.getByLabel('Bench Press, set 3, reps').fill('6');
  await button('Save changes').tap();
  await title(page, 'Heavy Push');
  const two = await stored('two');
  ok('saves the name, time, length and sets', two.name === 'Heavy Push' && two.start === at(1, 0, 5) && two.end - two.start === 70 * 6e4 && JSON.stringify(two.exercises[0].sets.map((s) => [s.weight, s.reps, s.done])) === '[[150,8,true],[145,8,true],[145,6,true]]', JSON.stringify(two));
  ok('its records are worked out again', await shows(page.getByText('150 lb x 8').first()) && await shows(page.getByText('Heaviest weight, Bench Press')));

  // Records and the next workout follow the change.
  await go('records');
  ok('the bests follow the change', await shows(page.getByRole('link', { name: /Bench Press.*150 lb x 8/s })));

  // Move it to before the others: the calendar, order and records follow.
  await go('edit-workout?id=two');
  await page.getByRole('button', { name: /^Day/ }).tap();
  const target = at(6, 0, 5);
  const inside = page.getByRole('dialog');
  await inside.getByRole('button', { name: 'Previous month' }).waitFor();
  if (!(await inside.getByRole('button', { name: new RegExp(`^${day(target)}`) }).count())) await inside.getByRole('button', { name: 'Previous month' }).tap();
  await inside.getByRole('button', { name: new RegExp(`^${day(target)}`) }).tap();
  await inside.waitFor({ state: 'hidden' });
  await button('Save changes').tap();
  await until(async () => (await stored('two')).start === target);
  ok('moves to another day and keeps its time and length', (await stored('two')).start === target && (await stored('two')).end === target + 70 * 6e4);
  await go('workouts');
  ok('the calendar follows', await (await find(target)).isVisible());
  const order = async () => (await page.getByRole('link', { name: /min,/ }).allInnerTexts()).map((t) => t.split('\n')[0]);
  await until(async () => (await order()).length === 3);
  ok('history is in order of day', JSON.stringify(await order()) === '["Pull Day","Push Day","Heavy Push"]', JSON.stringify(await order()));

  // Leaving with changes asks, and undo works here too.
  await go('edit-workout?id=one');
  await button('Bench Press, set 2, options').tap();
  await button('Remove set').tap();
  ok('a set can be removed', await until(async () => !(await page.getByLabel('Bench Press, set 2, reps').count())));
  await button('Undo').tap();
  ok('and put back', await shows(page.getByLabel('Bench Press, set 2, reps')));
  await button('Options for Bench Press').tap();
  await button('Remove exercise').tap();
  await button('Undo').tap();
  ok('an exercise can be put back', await shows(page.getByLabel('Bench Press, set 1, reps')));
  await page.getByLabel('Workout note').fill('Slept badly');
  await button('Back').tap();
  await button('Keep editing').tap();
  ok('leaving asks first', await page.getByLabel('Workout note').inputValue() === 'Slept badly');
  await button('Back').tap();
  await button('Discard changes').tap();
  await title(page, 'Push Day');
  ok('discarding leaves it as it was', (await stored('one')).note === '');

  // A start time that has not come yet.
  await seed(page, server.app, [make('now', Date.now() - 6e4, lift(100), 'Today')], 'edit-workout?id=now');
  const later = new Date(Date.now() + 36e5);
  if (later.getDate() === new Date().getDate()) {
    await page.getByLabel('Hour it started').fill(String(later.getHours() % 12 || 12));
    await button(later.getHours() < 12 ? 'AM' : 'PM').tap();
    await page.getByLabel('Minute it started').fill('59');
    await button('Save changes').tap();
    ok('refuses a time that has not come yet', await shows(page.getByText('That start time has not come yet.')));
  }
  await go('edit-workout?id=nope');
  await title(page, 'Workout not found');

  // An active workout is not touched by any of this.
  await go('');
  await button('Start an empty workout').tap();
  await go('history?id=one');
  await button('Edit workout').tap();
  await page.getByLabel('Bench Press, set 1, weight in lb').fill('99');
  await button('Save changes').tap();
  await until(async () => (await stored('one')).exercises[0].sets[0].weight === 99);
  ok('the workout going on is left alone', (await saved(page, 'active'))[0].exercises.length === 0);
});
