import { expect, test } from './support.js';

const stored = page => page.evaluate(() => JSON.parse(localStorage.getItem('english-tracker-state-v1')));

test('a whole lesson fits the screen and ends in a result', async ({ page, lesson }) => {
  await page.getByRole('button', { name: 'やめる' }).click();
  await page.getByRole('button', { name: /意見を伝える/ }).click();
  await page.getByRole('button', { name: '全部通して練習' }).click();
  let questions = 0;
  for (let step = 0; step < 25 && !page.url().endsWith('#/result'); step += 1) {
    await lesson.expectControlsToFit();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    if (await page.locator('.question-hero').isVisible()) {
      questions += 1;
      await page.getByLabel('英語の回答').fill('I think a simple plan works better.');
      await lesson.button('確認する').click();
      await expect(page.getByText('お手本の答え')).toBeVisible();
    } else await page.getByRole('button', { name: '話さずに評価する' }).click();
    await expect(lesson.ratings).toBeVisible();
    await lesson.expectControlsToFit();
    await lesson.rate(step === 0 ? 'まだ' : 'できた');
  }
  await expect(page).toHaveURL(/#\/result$/);
  await expect(page.getByText(/まだ 1$/)).toBeVisible();
  expect(questions).toBeGreaterThan(0);
  await page.goBack();
  await expect(page).not.toHaveURL(/#\/session$/);
});

test('three quick taps rate one card once', async ({ page, lesson }) => {
  await page.getByRole('button', { name: '話さずに評価する' }).click();
  await page.locator('.rating-button', { hasText: 'できた' }).evaluate(item => { item.click(); item.click(); item.click(); });
  await expect(page.getByText(/^2 \/ /)).toBeVisible();
  expect(Object.values((await stored(page)).days)[0].reviews).toBe(1);
  expect(lesson.api.calls).toEqual([]);
});

test('a reload during a lesson goes home and keeps progress', async ({ page, lesson }) => {
  await page.getByRole('button', { name: '話さずに評価する' }).click();
  await lesson.rate('できた');
  await page.reload();
  await expect(page.getByRole('button', { name: '今日のレッスンを始める' })).toBeInViewport();
  await expect(page.getByText('今日 1 / 10')).toBeVisible();
});

test('two tabs keep the progress of both', async ({ page, lesson, context }) => {
  const other = await context.newPage();
  await other.goto('/');
  await other.getByRole('button', { name: '今日のレッスンを始める' }).click();
  await other.getByRole('button', { name: '話さずに評価する' }).click();
  await other.locator('.rating-button', { hasText: 'できた' }).click();
  await page.getByRole('button', { name: '話さずに評価する' }).click();
  await lesson.rate('できた');
  expect(Object.values((await stored(page)).days)[0].reviews).toBe(2);
});

test('a desktop hears through the browser on phrase cards and sends nothing', async ({ page, lesson, isMobile }) => {
  test.skip(isMobile, 'desktop behaviour');
  await lesson.button('話す').click();
  await expect(page.getByText('聞こえた英文: I think chat')).toBeVisible();
  expect(await lesson.recognitions()).toBe(1);
  expect(lesson.api.calls).toEqual([]);
});

test('words that do not belong are struck through in the answer and the controls still fit', async ({ page, lesson }) => {
  await lesson.button('キーボードで入力').click();
  await page.getByLabel('英文を入力').fill('I really think that chat works better for quick questions');
  await lesson.button('確認する').click();
  await expect(page.getByText('余分な語: really、that')).toBeVisible();
  await expect(page.locator('.extra-word')).toHaveText(['really', 'that']);
  await expect(page.locator('.extra-word').first()).toHaveCSS('text-decoration-line', 'line-through');
  await lesson.expectControlsToFit();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
