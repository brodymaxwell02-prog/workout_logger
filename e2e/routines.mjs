import { run, saved, title, until } from './lib.mjs';

await run('routines', async ({ server, phone, ok }) => {
  const ctx = await phone();
  let page = await ctx.newPage();
  const button = (name) => page.getByRole('button', { name, exact: true });
  const names = async () => (await page.getByRole('button', { name: /^Start / }).evaluateAll((l) => l.map((b) => b.getAttribute('aria-label').slice(6)))).join();
  await page.goto(`${server.app}/routines`);
  await title(page, 'Routines');
  for (const [split, list] of [['Upper / Lower', 'Upper A,Lower A,Upper B,Lower B'], ['Full Body', 'Full Body A,Full Body B,Full Body C'], ['Bro Split', 'Chest Day,Back Day,Shoulder Day,Arm Day,Legs and Abs'], ['My routines', ''], ['Push / Pull / Legs', 'Push Day,Pull Day,Leg Day']]) {
    await button(split).tap();
    ok(`${split} has its routines`, (await names()) === list, await names());
  }

  await button('Upper / Lower').tap();
  await button('Follow this split').tap();
  await page.getByText(/You follow this split/).waitFor();
  await page.getByRole('link', { name: 'Home', exact: true }).tap();
  await page.getByText('Next in Upper / Lower').waitFor();
  ok('Home suggests from the split being followed', await page.getByRole('button', { name: 'Start Upper A' }).isVisible());

  // Editing a ready-made one.
  await page.goto(`${server.app}/routines`);
  await button('Options for Upper A').tap();
  await button('Edit').tap();
  await title(page, 'Edit routine');
  await page.getByLabel('Name', { exact: true }).fill('Lower A');
  await button('Save routine').tap();
  await page.getByText('You already have a routine with that name.').waitFor();
  await page.getByLabel('Name', { exact: true }).fill('Upper Heavy');
  await button('Bench Press, sets, more').tap();
  await page.getByLabel('Bench Press, weight in lb').fill('137.5');
  await button('Options for Barbell Row').tap();
  await button('Move up').tap();
  await button('Options for Overhead Press').tap();
  await button('Remove exercise').tap();
  await button('Back').tap();
  await page.getByText('Leave without saving?').waitFor();
  await button('Keep editing').tap();
  ok('Back asks first when something changed', (await page.getByLabel('Name', { exact: true }).inputValue()) === 'Upper Heavy');
  await button('Save routine').tap();
  await title(page, 'Routines');
  await page.close();
  page = await ctx.newPage();
  await page.goto(`${server.app}/routines`);
  await title(page, 'Routines');
  const [r] = await saved(page, 'routine');
  ok('a ready-made routine can be changed and stays changed', (await names()).startsWith('Upper Heavy,') && r.exercises[0].name === 'Barbell Row' && r.exercises[1].sets === 4 && r.exercises[1].weight === 137.5 && r.exercises.length === 5, JSON.stringify(r));

  await button('Options for Upper Heavy').tap();
  await button('Edit').tap();
  await page.getByLabel('Name', { exact: true }).fill('Nope');
  await button('Back').tap();
  await button('Discard changes').tap();
  await title(page, 'Routines');
  ok('changes can be discarded', (await names()).startsWith('Upper Heavy,') && (await page.getByText('Your changes are not saved yet.').count()) === 0);

  await button('Options for Upper B').tap();
  await button('Duplicate').tap();
  ok('can be copied', await until(async () => (await names()).endsWith('Upper B copy')));
  await button('Options for Upper B').tap();
  await button('Remove routine').tap();
  await button('Keep it').tap();
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  ok('asks before removing', (await names()).includes('Upper B,'));
  await button('Options for Upper B').tap();
  await button('Remove routine').tap();
  await button('Remove routine and keep past workouts').tap();
  await until(async () => !(await names()).includes('Upper B,'));
  await page.reload();
  await title(page, 'Routines');
  ok('a removed routine stays removed', (await names()) === 'Upper Heavy,Lower A,Lower B,Upper B copy', await names());

  // A new one, in a new split.
  await button('New routine').tap();
  await title(page, 'New routine');
  await button('Save routine').tap();
  await page.getByText('Give the routine a name.').waitFor();
  await page.getByLabel('Name', { exact: true }).fill('Arnold 1');
  await button('Save routine').tap();
  await page.getByText('Add at least one exercise.').waitFor();
  await button('New split').tap();
  await page.getByLabel('Name of the new split').fill('Arnold');
  await button('Add exercises').tap();
  await page.getByLabel('Search exercises').fill('plank');
  await page.getByRole('button', { name: /^Plank/ }).first().tap();
  await page.getByLabel('Search exercises').fill('pull up');
  await page.getByRole('button', { name: /^Pull-up/ }).first().tap();
  await button('Add 2 exercises').tap();
  await button('Options for Plank').tap();
  await button('Superset with next').tap();
  ok('two exercises can be a superset', (await page.getByText('Superset', { exact: true }).count()) === 2);
  ok('a hold is set in seconds', await button('Plank, seconds, more').isVisible());
  await button('Save routine').tap();
  await title(page, 'Routines');
  await button('Arnold').tap();
  ok('a new split gets its own tab', (await names()) === 'Arnold 1');
  await button('Start Arnold 1').tap();
  await title(page, 'Arnold 1');
  ok('starts with its exercises and goals', (await page.getByText('Goal: 3 x 30 sec').isVisible()) && (await page.getByText('Superset', { exact: true }).count()) === 2);
  await ctx.close();
});
