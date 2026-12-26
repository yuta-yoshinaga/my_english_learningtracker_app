import { expect, test } from './support.js';

test('a unit part and its result fit on iPhone width and advance to the next part', async ({ page, lesson }) => {
  await lesson.button('やめる').click();
  await page.locator('.unit-link').first().click();
  await expect(page.getByRole('heading', { name: 'パート1 フレーズ' })).toBeVisible();
  await lesson.expectControlsToFit();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.locator('.bottom-zone').getByRole('button', { name: 'パート1を始める', exact: true }).click();
  for (let i = 0; i < 4; i += 1) {
    await page.getByRole('button', { name: '話さずに評価する' }).click();
    await lesson.rate('できた');
  }
  await expect(page).toHaveURL(/#\/result$/);
  await expect(page.getByText('パート1 / 3 が終わりました。')).toBeVisible();
  await lesson.expectControlsToFit();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await lesson.button('次のパートへ').click();
  await expect(page).toHaveURL(/#\/session$/);
});
