import { run, saved, seed, title, until } from './lib.mjs';

const key = (ago) => { const d = new Date(); d.setDate(d.getDate() - ago); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-'); };
const oats = (id, amount = 1) => ({ id, name: 'Oats', per: [400, 10, 70, 8], units: [['cup', 100], ['g', 1], ['oz', 28.35]], unit: 0, amount });
const meal = (ago, slot, foods) => ({ kind: 'meal', id: `${key(ago)} ${slot}`, updatedAt: 1, data: { day: key(ago), slot, foods } });

await run('meals', async ({ server, phone, ok, checkAxe }) => {
  const ctx = await phone({ serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const button = (name) => page.getByRole('button', { name, exact: true });
  const shows = (locator) => until(() => locator.isVisible());
  // The screen behind this one is still there but hidden, so only what can be seen counts.
  const sees = (text) => shows(page.getByText(text, { exact: true }).filter({ visible: true }).first());
  const go = (path) => page.goto(`${server.app}/${path}`);
  const at = async (slot, ago = 0) => (await saved(page, 'meal')).find((m) => m.slot === slot && m.day === key(ago))?.foods ?? [];
  const search = (text) => page.getByLabel('Search foods').fill(text);
  const sheet = page.getByRole('dialog');

  await go('meals');
  await title(page, 'Meals');
  ok('starts with no goals and nothing logged', await sees('Set goals') && (await page.getByText('Nothing logged yet').count()) === 4);
  ok('days that have not come yet cannot be opened', await button('Next day').isDisabled());

  // One tap.
  await button('Add food to breakfast').tap();
  await title(page, 'Add to breakfast');
  await search('eggs');
  await button('Add Egg').tap();
  ok('a food is added with one tap', await until(async () => (await at('breakfast')).length === 1) && await sees('72 calories so far'), JSON.stringify(await at('breakfast')));
  await button('Undo').tap();
  ok('and taken back', await until(async () => (await at('breakfast')).length === 0) && await sees('Nothing added yet'));
  // Quick taps are all kept.
  for (let i = 0; i < 3; i++) await button('Add Egg').tap();
  ok('quick taps are all kept', await until(async () => (await at('breakfast')).length === 3), String((await at('breakfast')).length));

  // The full list, and an amount in another unit.
  await search('minestrone');
  ok('searches the full list', await shows(page.getByRole('button', { name: /minestrone/i }).first()));
  await search('banana');
  await page.getByRole('button', { name: /^Banana / }).first().tap();
  await sheet.waitFor();
  const issues = await checkAxe(page);
  ok('the food sheet is accessible', !issues, issues);
  await page.keyboard.press('Escape');
  ok('Escape closes it', await until(async () => !(await sheet.count())));
  await page.getByRole('button', { name: /^Banana / }).first().tap();
  await sheet.getByRole('button', { name: 'g', exact: true }).tap();
  await sheet.getByLabel('Amount', { exact: true }).fill('');
  await sheet.getByRole('button', { name: 'Add to breakfast' }).tap();
  ok('an empty amount is pointed out', await shows(sheet.getByText('Enter how much it was.')));
  await sheet.getByLabel('Amount', { exact: true }).fill('150');
  await sheet.getByRole('button', { name: 'More', exact: true }).tap();
  await sheet.getByRole('button', { name: 'Add to breakfast' }).tap();
  await until(async () => (await at('breakfast')).length === 4);
  const banana = (await at('breakfast'))[3];
  ok('adds the amount and unit that were set', banana?.amount === 160 && banana.units[banana.unit][0] === 'g', JSON.stringify(banana));
  await search('qqqq');
  ok('says when nothing matches', await sees('No match. Try fewer words, or create your own food.'));

  // A food from its label. The search is used as its name.
  await search('Fudge bar 9');
  await button('Create your own food').tap();
  await title(page, 'Create food');
  ok('starts with what was searched for', (await page.getByLabel('Name', { exact: true }).inputValue()) === 'Fudge bar 9');
  await button('Save food').tap();
  ok('asks for a number', await sees('Fill in at least one number from the label.'));
  await page.getByLabel('Protein, g').fill('20');
  await page.getByLabel('Carbs, g').fill('22');
  await page.getByLabel('Fat, g').fill('7.5');
  await page.getByLabel(/^Weight of one serving/).fill('60');
  await button('Save food').tap();
  await title(page, 'Add to breakfast');
  await button('Add Fudge bar 9').tap();
  await until(async () => (await at('breakfast')).length === 5);
  const [own] = await saved(page, 'food');
  ok('works out the calories and logs it', own.label[0] === 236 && own.serving === 60 && await shows(page.getByRole('button', { name: /^Fudge bar 9.*236/s })), JSON.stringify(own));
  // Changing it later leaves the past alone.
  await page.getByRole('button', { name: /^Fudge bar 9/ }).tap();
  await button('Edit this food').tap();
  await page.getByLabel('Calories', { exact: true }).fill('999');
  await button('Save food').tap();
  await until(async () => (await saved(page, 'food'))[0].label[0] === 999);
  ok('changing a food leaves logged days alone', Math.round((await at('breakfast'))[4].per[0] * 0.6) === 236);
  await button('My foods').tap();
  await page.getByRole('button', { name: /^Fudge bar 9/ }).tap();
  await button('Remove from my foods').tap();
  ok('a food can be removed', await until(async () => !(await saved(page, 'food')).length) && (await at('breakfast')).length === 5);
  await button('Undo').tap();
  ok('and brought back', await until(async () => (await saved(page, 'food')).length === 1));
  await search('');
  await button('Recent').tap();
  ok('recent foods are listed once each', await until(async () => (await page.getByRole('button', { name: 'Add Egg', exact: true }).count()) === 1));
  await button('Done').tap();
  await title(page, 'Meals');

  // Change and remove from the day.
  await page.getByRole('button', { name: /^Banana/ }).tap();
  await sheet.getByLabel('Amount', { exact: true }).fill('100');
  await button('Save').tap();
  ok('an amount can be changed', await until(async () => (await at('breakfast'))[3]?.amount === 100));
  await page.getByRole('button', { name: /^Banana/ }).tap();
  await button('Remove from meal').tap();
  await until(async () => (await at('breakfast')).length === 4);
  await button('Undo').tap();
  ok('a removed food goes back to its place', await until(async () => (await at('breakfast'))[3]?.name === 'Banana'));

  // Goals.
  await button('Set goals').tap();
  await button('Save goals').tap();
  ok('goals need a number', await sees('Fill in at least one goal.'));
  await page.getByLabel('Protein, g').fill('50');
  ok('warns about very low goals', await shows(page.getByText(/200 calories a day.*very low for most adults/)));
  await page.getByLabel('Protein, g').fill('180');
  await page.getByLabel('Carbs, g').fill('260');
  await page.getByLabel('Fat, g').fill('75');
  await button('Save goals').tap();
  ok('goals are shown and saved', await shows(page.getByText(/^of 2,435 calories, [\d,]+ left$/)) && (await saved(page, 'settings'))[0].goals.carbs === 260);
  await page.reload();
  ok('and are still there after opening again', await shows(page.getByText(/^of 2,435 calories/)));

  // Saved meals, copying, other days.
  await seed(page, server.app, [meal(1, 'lunch', [oats('o1'), oats('o2', 2)]), meal(2, 'lunch', [oats('o3')])], 'meals');
  await button('Options for lunch').tap();
  await button('Copy from the day before').tap();
  ok('copies the day before', await until(async () => (await at('lunch')).length === 2) && !(await at('lunch')).some((f) => f.id === 'o1'));
  await button('Options for lunch').tap();
  await button('Save as a meal').tap();
  await button('Save meal').tap();
  ok('a meal needs a name', await sees('Give the meal a name.'));
  await page.getByLabel('Meal name').fill('Usual lunch');
  await button('Save meal').tap();
  await until(async () => (await saved(page, 'savedmeal')).length === 1);
  await button('Options for lunch').tap();
  await button('Remove all foods').tap();
  ok('all foods can be removed', await until(async () => !(await at('lunch')).length));
  await button('Undo').tap();
  ok('and brought back', await until(async () => (await at('lunch')).length === 2));
  await button('Options for dinner').tap();
  await button('Add a saved meal').waitFor();
  ok('nothing to copy is not offered', !(await button('Copy from the day before').count()) && !(await button('Remove all foods').count()));
  await button('Add a saved meal').tap();
  await title(page, 'Add to dinner');
  await page.getByRole('button', { name: /^Usual lunch/ }).tap();
  ok('a saved meal shows what is in it', await shows(sheet.getByText('2 cups')));
  await button('Add to dinner').tap();
  ok('and is added whole', await until(async () => (await at('dinner')).length === 2) && await sees('1,200 calories so far'));
  await button('Done').tap();
  ok('the average covers days with food', await shows(page.getByText('Last 7 days, 2 days with food logged')) && await sees('800'));
  await button('Previous day').tap();
  ok('another day can be opened', await sees('Yesterday') && await shows(page.getByText('1,200 cal', { exact: true })));
  await button('Add food to snacks').tap();
  ok('and says which day it is', await sees('Yesterday'));
  await search('egg');
  await button('Add Egg').tap();
  ok('food goes to that day', await until(async () => (await at('snacks', 1)).length === 1) && !(await at('snacks')).length);
  await button('Done').tap();
  ok('and comes back to it', await sees('Yesterday'));

  // Odd addresses.
  await go('add-food?day=2999-01-01&slot=brunch');
  await title(page, 'Add to snacks');
  ok('a day that has not come yet becomes today', await sees('Today'));
  await go('own-food?id=nope');
  await title(page, 'Create food');
  await page.getByLabel('Name', { exact: true }).fill('Half');
  await button('Back').tap();
  await button('Keep editing').tap();
  ok('leaving a food asks first', (await page.getByLabel('Name', { exact: true }).inputValue()) === 'Half');

  // Everything goes with a full delete.
  await go('profile');
  await page.getByRole('button', { name: /^Delete/ }).first().tap();
  await sheet.getByRole('button', { name: /^Delete/ }).tap();
  ok('deleting everything removes meals too', await until(async () => !(await saved(page, 'meal')).length && !(await saved(page, 'food')).length && !(await saved(page, 'savedmeal')).length));
});
