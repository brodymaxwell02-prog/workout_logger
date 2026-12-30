import { fileURLToPath } from 'node:url';
import { past, run, saved, seed, title, until } from './lib.mjs';

const PHOTO = fileURLToPath(new URL('fixtures/photo-with-location.jpg', import.meta.url));

await run('library', async ({ server, phone, ok }) => {
  const ctx = await phone();
  const page = await ctx.newPage();
  const button = (name) => page.getByRole('button', { name, exact: true });
  const rows = () => page.locator('[role=link],a').filter({ hasText: /, (barbell|dumbbell|machine|cable|bodyweight|yours)/ });
  const count = (text) => page.getByText(text, { exact: true }).waitFor();
  await page.goto(`${server.app}/routines`);
  await page.getByRole('link', { name: /Exercise library/ }).tap();
  await title(page, 'Exercises');
  await count('970 exercises');
  ok('opens from Routines with common exercises first', (await rows().first().innerText()).startsWith('Bench Press'));

  const search = page.getByLabel('Search exercises');
  for (const [text, first] of [['rdl', 'Romanian Deadlift'], ['deadlifts', 'Deadlift'], ['BENCH', 'Bench Press'], ['db curl', 'Dumbbell Curl']]) {
    await search.fill(text);
    ok(`finds ${first} for "${text}"`, await until(async () => (await rows().first().innerText()).split('\n')[0] === first), await rows().first().innerText());
  }
  await search.fill('zzzz');
  await page.getByText(/Nothing matches/).waitFor();
  ok('says so when nothing matches', true);
  await search.fill('');
  await button('Chest').tap();
  await button('Cable').tap();
  ok('filters by muscle and equipment', await until(async () => (await rows().allInnerTexts()).every((t) => t.includes('cable')) && !(await page.getByText('970 exercises', { exact: true }).count())));
  await button('All').tap();
  await button('Any equipment').tap();
  await count('970 exercises');
  await button('Show more').tap();
  ok('shows more on request', (await page.locator('a[href*="exercise?id="]').count()) === 80, String(await page.locator('a[href*="exercise?id="]').count()));

  // Making one.
  await button('Create your own exercise').tap();
  await title(page, 'New exercise');
  await button('Save exercise').tap();
  await page.getByText('Enter a name.').waitFor();
  await page.getByLabel('Name', { exact: true }).fill('bench  press');
  await button('Save exercise').tap();
  await page.getByText('That name is taken.').waitFor();
  ok('refuses an empty name and a taken one', (await saved(page, 'exercise')).length === 0);
  await page.getByLabel('Name', { exact: true }).fill('Blue Leg Press');
  await button('Legs').tap();
  await page.getByLabel(/Setup notes/).fill('Seat 4');
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), button('Add a photo').tap()]);
  await chooser.setFiles(PHOTO);
  await page.getByAltText('Your photo', { exact: true }).waitFor();
  await button('Save exercise').tap();
  await title(page, 'Blue Leg Press');
  ok('shows the notes and the photo', (await page.getByText('Seat 4').isVisible()) && (await page.getByAltText('Your photo of Blue Leg Press').isVisible()));
  const [photo] = await saved(page, 'photo');
  const info = await page.evaluate(async (url) => {
    const i = new Image();
    i.src = url;
    await i.decode();
    const c = document.createElement('canvas');
    [c.width, c.height] = [i.width, i.height];
    const x = c.getContext('2d');
    x.drawImage(i, 0, 0);
    return { w: i.width, h: i.height, top: [...x.getImageData(i.width / 2, 20, 1, 1).data], bytes: atob(url.split(',')[1]) };
  }, photo);
  ok('the photo is small and the right way up', info.w === 450 && info.h === 720 && info.top[0] > 150 && info.top[2] < 90, JSON.stringify({ ...info, bytes: 0 }));
  ok('the photo no longer holds a location or the camera', !/Exif|SecretCam|GPS/.test(info.bytes));

  await page.goto(`${server.app}/exercises`);
  await count('971 exercises');
  ok('comes first in the library', (await page.locator('a[href*="exercise?id="]').first().innerText()).startsWith('Blue Leg Press'));
  await button('My exercises').tap();
  await count('1 exercise');
  ok('has its own filter', true);
  await page.getByRole('link', { name: /Blue Leg Press/ }).tap();
  await button('Edit exercise').tap();
  await title(page, 'Edit exercise');
  ok('editing starts with what was saved', (await page.getByLabel('Name', { exact: true }).inputValue()) === 'Blue Leg Press' && (await page.getByAltText('Your photo', { exact: true }).isVisible()));

  // Leaving by swiping back keeps what was typed.
  await page.getByLabel('Name', { exact: true }).fill('Red Leg Press');
  await page.goBack();
  await page.getByText('Your changes are not saved yet.').waitFor();
  await button('Go back').tap();
  await title(page, 'Edit exercise');
  ok('going back by accident does not lose changes', (await page.getByLabel('Name', { exact: true }).inputValue()) === 'Red Leg Press');
  await button('Save exercise').tap();
  await title(page, 'Red Leg Press');
  ok('saves the new name', (await saved(page, 'exercise'))[0].name === 'Red Leg Press');
  const own = (await saved(page, 'exercise'))[0].id;

  // Removing it. A past workout still uses it.
  await seed(page, server.app, [past('w1', 1, [[own, 'Red Leg Press', [[200, 10]]]])], `exercise?id=${own}`);
  await title(page, 'Red Leg Press');
  ok('shows the last times it was done', await page.getByRole('link', { name: /200 lb x 10/ }).isVisible());
  await button('Remove exercise').tap();
  await button('Keep it').tap();
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  ok('asks before removing', (await saved(page, 'photo')).length === 1);
  await button('Remove exercise').tap();
  await button('Remove it with its photo and notes').tap();
  await title(page, 'Exercises');
  await count('970 exercises');
  const [left] = await saved(page, 'exercise');
  ok('removing erases the photo and notes', (await saved(page, 'photo')).length === 0 && left.notes === '' && left.removed);
  await page.goto(`${server.app}/history?id=w1`);
  await page.getByText('Red Leg Press').waitFor();
  ok('past workouts keep its name', true);

  // A photo on a built-in exercise.
  await page.goto(`${server.app}/exercise?id=legpress`);
  await title(page, 'Leg Press');
  await page.getByText('How to do it').waitFor();
  const pick = async (file) => {
    const [c] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: /Use your own photo|Change your photo/ }).tap()]);
    await c.setFiles(file);
  };
  await pick({ name: 'x.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not a photo') });
  await page.getByText(/could not be opened/).waitFor();
  ok('a broken photo says so', (await saved(page, 'photo')).length === 0);
  await pick(PHOTO);
  await page.getByAltText('Your photo of Leg Press').waitFor();
  await button('Remove your photo').tap();
  await page.getByAltText('Your photo of Leg Press').waitFor({ state: 'detached' });
  ok('a built-in exercise can show your photo, and stop', await until(async () => (await saved(page, 'photo')).length === 0));

  await page.goto(`${server.app}/exercise?id=nope`);
  await title(page, 'Exercise not found');
  ok('a wrong address says so', true);
  await ctx.close();
});
