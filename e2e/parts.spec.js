import { expect, test } from './support.js';
import { UNITS } from '../public/js/content/index.js';

test('unit home button stays visible and fits at 320px', async ({ page, lesson }) => {
  await lesson.button('やめる').click();
  await page.setViewportSize({ width: 320, height: 720 });
  const home = lesson.button('ホームへ');
  await expect(page.locator('.unit-link')).toHaveCount(UNITS.length);
  for (let index = 0; index < UNITS.length; index += 1) {
    await page.locator('.unit-link').nth(index).click();
    await expect(home).toBeInViewport({ ratio: 1 });
    const box = await home.boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.height, 'the label wraps').toBeLessThan(56);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const scrolled = await page.locator('.screen-scroll').evaluate(area => {
      area.scrollTop = area.scrollHeight;
      return area.scrollTop;
    });
    expect(scrolled).toBeGreaterThan(0);
    await expect(home).toBeInViewport({ ratio: 1 });
    await home.click();
    await expect(page).toHaveURL(/#\/$/);
  }
});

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
