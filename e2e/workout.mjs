import { past, run, saved, seed, title, until } from './lib.mjs';

await run('workout', async ({ server, phone, ok, engine }) => {
  const ctx = await phone(engine === 'chromium' ? { isMobile: true } : {});
  const page = await ctx.newPage();
  const button = (name) => page.getByRole('button', { name, exact: true });
  const check = (name) => page.getByRole('checkbox', { name: `${name}, done` });
  const box = (name) => page.getByLabel(name, { exact: true });
  const active = async () => (await saved(page, 'active'))[0];
  const sets = async (i) => (await active()).exercises[i].sets;
  // Eight days ago is never in this week, so the week on Home only counts what is done here.
  await seed(page, server.app, [past('w1', 8, [['benchpress', 'Bench Press', [[45, 10, 'warmup'], [135, 8], [135, 7]]]])]);

  await page.getByText('Next in Push / Pull / Legs').waitFor();
  ok('Home suggests the routine after the last one', await button('Start Pull Day').isVisible());
  await page.goto(`${server.app}/routines`);
  await button('Start Push Day').tap();
  await title(page, 'Push Day');
  const row = async (n) => [await box(`Bench Press, set ${n}, weight in lb`).inputValue(), await box(`Bench Press, set ${n}, reps`).inputValue()].join('x');
  ok('fills in last time, warm-up included', [await row('W'), await row(1), await row(2), await row(3)].join() === '45x10,135x8,135x7,135x7');
  ok('shows last time next to it', await page.getByText('135 x 8').isVisible());

  await check('Bench Press, set W').tap();
  ok('a repeat set takes one tap, and starts the rest', await until(async () => (await sets(0))[0].done && (await active()).rest?.length === 90));
  const { end } = (await active()).rest;
  await page.waitForTimeout(1200);
  await button('+15 seconds of rest').tap();
  ok('rest can be made 15 seconds longer', await until(async () => (await active()).rest.end === end + 15_000), JSON.stringify([end, (await active()).rest]));
  await button('Skip rest').tap();
  await button('Skip rest').waitFor({ state: 'detached' });

  // Typing.
  const weight = box('Bench Press, set 1, weight in lb');
  await weight.tap();
  // The box selects its number a moment after the tap.
  await page.waitForTimeout(100);
  // On an iPhone, a new style during typing rewrites the text, and that can swallow the next digit.
  const style = () => weight.evaluate((e) => (({ color, fontFamily, fontWeight, fontSize }) => [color, fontFamily, fontWeight, fontSize].join())(getComputedStyle(e)));
  const plain = await style();
  await page.keyboard.type('140');
  ok('the first digit does not change how the text is written', (await style()) === plain, `${plain} ${await style()}`);
  ok('typing replaces the number, and the sets below follow', (await row(1)) === '140x8' && (await row(2)) === '140x7', `${await row(1)} ${await row(2)}`);
  for (const [text, shown] of [['142,5', '142,5'], ['142.5', '142.5'], ['-5', '142.5'], ['9999', '142.5'], ['abc', '142.5'], ['', '']]) {
    await weight.fill(text);
    ok(`"${text}" in the weight box shows "${shown}"`, (await weight.inputValue()) === shown, await weight.inputValue());
  }
  await check('Bench Press, set 1').tap();
  await page.getByText('Enter weight and reps first. Use 0 for no weight.').waitFor();
  ok('a set without a weight is not logged', !(await sets(0))[1].done);
  await weight.fill('142,5');
  await check('Bench Press, set 1').tap();
  ok('a comma works as a decimal point', await until(async () => (await sets(0))[1].done && (await sets(0))[1].weight === 142.5));
  await check('Bench Press, set 1').tap();
  ok('a check can be taken back', await until(async () => !(await sets(0))[1].done && !(await active()).rest));
  await check('Bench Press, set 1').tap();

  // Set options.
  await button('Bench Press, set 3, options').tap();
  await button('Drop set').tap();
  ok('tapping the number changes the type', await until(async () => (await sets(0))[3].type === 'drop') && (await button('Bench Press, set D, options').isVisible()));
  await button('Bench Press, set D, options').tap();
  await button('Duplicate').tap();
  ok('a set can be copied', await until(async () => (await sets(0)).length === 5));
  await button('Add set to Bench Press').tap();
  ok('a set can be added', await until(async () => (await sets(0)).length === 6));

  // Swiping. Scrolling must not remove anything.
  const swipe = async (dx, dy) => {
    const at = await button('Bench Press, set 2, options').boundingBox();
    const [x, y] = [330, at.y + 23];
    if (engine === 'chromium') {
      const cdp = await ctx.newCDPSession(page);
      const send = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
      await send('touchStart', [{ x, y }]);
      // At the speed of a finger. After an instant swipe the browser ignores the next tap, on any website.
      for (let i = 1; i <= 8; i++) {
        await send('touchMove', [{ x: x + (dx * i) / 8, y: y + (dy * i) / 8 }]);
        await page.waitForTimeout(25);
      }
      await page.waitForTimeout(80);
      await send('touchEnd', []);
    } else {
      await page.mouse.move(x, y);
      await page.mouse.down();
      for (let i = 1; i <= 8; i++) await page.mouse.move(x + (dx * i) / 8, y + (dy * i) / 8);
      await page.mouse.up();
    }
  };
  const before = (await sets(0)).map((s) => s.id).join();
  await swipe(-40, 0);
  await page.waitForTimeout(300);
  ok('a short swipe does nothing', (await sets(0)).map((s) => s.id).join() === before);
  await swipe(-10, -120);
  await page.waitForTimeout(300);
  ok('scrolling does not remove a set', (await sets(0)).map((s) => s.id).join() === before);
  await page.getByRole('heading', { level: 1 }).scrollIntoViewIfNeeded();
  await button('Bench Press, set 2, options').scrollIntoViewIfNeeded();
  await swipe(-180, 0);
  ok('a long swipe removes the set', await until(async () => (await sets(0)).length === 5));
  await button('Undo').tap();
  ok('Undo puts it back where it was', await until(async () => (await sets(0)).map((s) => s.id).join() === before), `${before} -> ${(await sets(0)).map((s) => s.id).join()}`);

  // Exercises.
  await button('Options for Incline Dumbbell Press').tap();
  await button('Superset with next').tap();
  const x = async () => (await active()).exercises;
  ok('makes a superset', await until(async () => (await x())[1].group && (await x())[1].group === (await x())[2].group));
  for (const f of ['weight in lb', 'reps']) {
    await box(`Incline Dumbbell Press, set 1, ${f}`).fill('50');
    await box(`Overhead Press, set 1, ${f}`).fill('60');
  }
  await button('Skip rest').tap();
  await check('Incline Dumbbell Press, set 1').tap();
  await until(async () => (await sets(1))[0].done);
  const mid = (await active()).rest;
  await check('Overhead Press, set 1').tap();
  ok('in a superset, rest waits for the last exercise', mid === null && (await until(async () => !!(await active()).rest)));
  await button('Options for Cable Fly').tap();
  await button('Remove exercise').tap();
  ok('an exercise can be removed', await until(async () => (await x()).length === 4));
  await button('Undo').tap();
  ok('and put back', await until(async () => (await x())[3]?.name === 'Cable Fly'));
  await button('Options for Cable Fly').tap();
  await button('Move down').tap();
  ok('and moved', await until(async () => (await x())[4].name === 'Cable Fly'));
  await button('Options for Bench Press').tap();
  await button('Add note').tap();
  await box('Note for Bench Press').fill('Elbows in');
  await button('Options for Bench Press').tap();
  await button('Remove note').tap();
  await button('Undo').tap();
  await box('Workout note').fill('Good day');
  ok('notes are saved', await until(async () => (await x())[0].note === 'Elbows in' && (await active()).note === 'Good day'), JSON.stringify([(await x()).map((e) => e.note), (await active()).note]));

  // Looking around while it runs.
  await page.getByRole('link', { name: /^(Superset)?\s*Bench Press/ }).first().tap();
  await title(page, 'Bench Press');
  await page.goBack();
  await title(page, 'Push Day');
  await button('Keep it going and look around').tap();
  await page.getByRole('button', { name: /Resume/ }).waitFor();
  await page.getByRole('link', { name: 'Workouts', exact: true }).tap();
  await title(page, 'Workouts');
  await page.getByRole('link', { name: 'Routines', exact: true }).tap();
  await button('Start Leg Day').tap();
  await page.getByText('You already have a workout going.').waitFor();
  ok('a second workout cannot replace the first', (await active()).name === 'Push Day');
  await button('Open it').tap();
  await title(page, 'Push Day');

  // Finishing.
  await button('Finish').tap();
  await page.getByText(/unchecked sets will be left out/).waitFor();
  await button('Keep going').tap();
  ok('finishing asks first, and names what is left out', !!(await active()));
  await button('Finish').tap();
  await button('Finish workout').tap();
  await button('Repeat this workout').waitFor();
  const all = await saved(page, 'workout');
  const done = all.find((w) => w.id !== 'w1');
  ok('goes into history with only the checked sets', !(await active()) && done.exercises.map((e) => `${e.name}:${e.sets.length}`).join() === 'Bench Press:2,Incline Dumbbell Press:1,Overhead Press:1', JSON.stringify(done.exercises.map((e) => [e.name, e.sets.length])));
  const text = await page.locator('main,[role=main]').last().innerText();
  ok('history shows sets, notes and totals', ['142.5 lb x 8', 'Warm-up', 'Elbows in', 'Good day', '7,240'].every((t) => text.includes(t)), text);
  await button('Back').tap();
  await page.getByRole('link', { name: 'Home', exact: true }).tap();
  await page.getByText('Recent workouts').waitFor();
  const home = await page.locator('main,[role=main]').first().innerText();
  ok('Home counts it', home.includes('7,240') && (await page.getByRole('img', { name: /today, trained/ }).count()) === 1, home);
  ok('Home moves on to the next routine', await button('Start Pull Day').isVisible());

  // Repeat, discard, delete.
  await page.getByRole('link', { name: /^Push Day/ }).first().tap();
  await button('Repeat this workout').tap();
  await title(page, 'Push Day');
  ok('repeating fills in what was done', (await row(1)) === '142.5x8' && (await active()).exercises.length === 3);
  await button('Finish').tap();
  await page.getByText('No finished sets yet').waitFor();
  await button('Keep going').tap();
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  await button('Discard workout').tap();
  await button('Keep going').tap();
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  ok('discarding asks first', !!(await active()));
  await button('Discard workout').tap();
  await page.getByRole('dialog').getByRole('button', { name: 'Discard workout' }).tap();
  await button('Repeat this workout').waitFor();
  ok('discarding leaves history alone', !(await active()) && (await saved(page, 'workout')).length === 2);
  await button('Delete workout').tap();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete workout' }).tap();
  ok('a workout can be deleted', await until(async () => (await saved(page, 'workout')).length === 1));

  // Units.
  await page.goto(`${server.app}/profile`);
  await button('kg').tap();
  await until(async () => (await saved(page, 'settings'))[0]?.units === 'kg');
  await page.goto(`${server.app}/history?id=w1`);
  await title(page, 'Push Day');
  ok('kilograms convert what is shown', await page.getByText('61.2 kg x 8').isVisible());
  await page.goto(`${server.app}/profile`);
  await button('lb').tap();
  await until(async () => (await saved(page, 'settings'))[0]?.units === 'lb');
  await page.goto(`${server.app}/history?id=w1`);
  await page.getByText('135 lb x 8').waitFor();
  ok('and 135 lb is still 135 lb', (await saved(page, 'workout'))[0].exercises[0].sets[1].weight === 135);

  // Starting empty.
  await page.goto(`${server.app}/workouts`);
  await button('Start an empty workout').tap();
  await page.getByText('Add your first exercise.').waitFor();
  await button('Add exercises').tap();
  await page.getByLabel('Search exercises').fill('my cable thing');
  await button('Create your own exercise').tap();
  await page.getByLabel('Name', { exact: true }).fill('My Cable Thing');
  await button('Save exercise').tap();
  await button('Add 1 exercise').tap();
  ok('an exercise can be made without leaving the workout', await until(async () => (await x())[0]?.name === 'My Cable Thing'));
  await button('Add exercises').tap();
  await page.getByLabel('Search exercises').fill('pullup');
  await page.getByRole('button', { name: /^Pull-up/ }).first().tap();
  await button('Add 1 exercise').tap();
  await box('Pull-up, set 1, reps').fill('8');
  await check('Pull-up, set 1').tap();
  ok('bodyweight needs no weight', await until(async () => (await sets(1))[0].done && (await sets(1))[0].weight === null));
  await ctx.close();
});
