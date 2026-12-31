import { expect, test } from './support.js';

async function openQuestion(page, lesson) {
  await page.getByRole('button', { name: 'やめる' }).click();
  await page.getByRole('button', { name: /意見を伝える/ }).click();
  await page.getByRole('button', { name: '全部通して練習' }).click();
  for (let step = 0; step < 25; step += 1) {
    if (await page.locator('.question-hero').count()) return;
    await page.getByRole('button', { name: '話さずに評価する' }).click();
    await lesson.rate('できた');
  }
  await expect(page.locator('.question-hero')).toHaveCount(1);
}

/** Wait until smooth scrolling has ended: something that only passes by is not visible to the user. */
const settled = page => page.locator('.screen-scroll').evaluate(async area => {
  for (let still = 0, last = -1; still < 20; last = area.scrollTop) {
    await new Promise(resolve => requestAnimationFrame(resolve));
    still = area.scrollTop === last ? still + 1 : 0;
  }
});

// Positions are rounded to parts of a pixel, so "all of it" is 95%.
for (const width of [320, 375]) {
  test(`long feedback and rating controls fit at ${width}px`, async ({ page, lesson }) => {
    await page.setViewportSize({ width, height: 667 });
    await openQuestion(page, lesson);
    lesson.api.feedback = { answered: true,
      corrected: 'I went to the community garden after work, where I helped my neighbours plant vegetables and learned how to care for them during the hot summer months.',
      mistakes: [
        { from: 'go', to: 'went', why: '過去のことなので過去形にします。' },
        { from: 'neighbor', to: 'neighbours', why: '複数の人なので複数形にします。' }
      ], comment: '仕事の後に庭で手伝ったことが伝わります。' };
    // Whoever is about to send an answer can read where it goes.
    await expect(page.getByText('答えの文は、確認のため')).toBeInViewport({ ratio: 0.95 });
    await lesson.expectControlsToFit();
    await page.getByLabel('英語の回答').fill('I go to garden after work and help neighbor.');
    await lesson.button('確認する').click();
    await expect(page.locator('.ai-feedback h3')).toHaveText('直した文');
    await expect(page.locator('.feedback-mistake')).toHaveCount(2);
    await settled(page);
    await expect(page.getByRole('heading', { name: '直した文' })).toBeInViewport({ ratio: 0.95 });
    await expect(page.locator('.feedback-corrected')).toBeInViewport({ ratio: 0.95 });
    await lesson.expectControlsToFit();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    // A second, shorter result must not end up above the visible part.
    lesson.api.feedback = { answered: true, mistakes: [], corrected: 'I went home.', comment: '伝わります。' };
    await page.getByLabel('英語の回答').fill('I went home.');
    await lesson.button('確認する').click();
    await expect(page.getByText('直すところはありません。')).toBeVisible();
    await settled(page);
    await expect(page.getByText('直すところはありません。')).toBeInViewport({ ratio: 0.95 });
    await expect(page.getByText('伝わります。', { exact: true })).toBeInViewport({ ratio: 0.95 });
  });
}

test('desktop typed answers request feedback without sending audio', async ({ page, lesson, isMobile }) => {
  test.skip(isMobile, 'desktop typing behaviour');
  await openQuestion(page, lesson);
  await page.getByLabel('英語の回答').fill('I think chat works better.');
  await lesson.button('確認する').click();
  await expect(page.locator('.ai-feedback')).toContainText('伝わります。');
  expect(lesson.api.calls).toEqual(['/api/feedback']);
});
