import { expect, test } from './support.js';
import { UNITS } from '../public/js/content/index.js';

test('review hints fit at 320px and 375px and leave visible blank slots', async ({ page, lesson }) => {
  await lesson.button('やめる').click();
  await page.locator('.unit-link').first().click();
  await page.getByRole('button', { name: 'パート1を始める' }).first().click();
  await expect(page.locator('.phrase-answer .frame')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'ヒントを見る' })).toBeVisible();
  await lesson.button('話さずに評価する').click();
  await lesson.rate('できた');
  const firstPhrase = UNITS[0].cards.find(card => card.kind === 'phrase');
  await expect.poll(() => page.evaluate(id => {
    const state = JSON.parse(localStorage.getItem('english-tracker-state-v1'));
    return Boolean(state?.cards[id]);
  }, firstPhrase.id)).toBe(true);
  await lesson.button('やめる').click();
  await page.locator('.unit-link').first().click();
  await expect(page.locator('.unit-part').first()).toContainText('1/4');
  await page.getByRole('button', { name: 'パート1を始める' }).first().click();

  for (const width of [320, 375]) {
    await page.setViewportSize({ width, height: 740 });
    await expect(page.getByRole('button', { name: 'ヒントを見る' })).toBeVisible();
    await lesson.button('ヒントを見る').click();
    await expect(page.getByRole('button', { name: 'もう少し見る' })).toBeVisible();
    await lesson.expectControlsToFit();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(await page.locator('.phrase-answer .slot').evaluateAll(slots =>
      slots.length > 0 && slots.every(slot => slot.getBoundingClientRect().width > 8))).toBe(true);

    await lesson.button('もう少し見る').click();
    await expect(page.getByRole('button', { name: 'もう少し見る' })).toHaveCount(0);
    await lesson.expectControlsToFit();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(await page.locator('.phrase-answer .slot').evaluateAll(slots =>
      slots.length > 0 && slots.every(slot => slot.getBoundingClientRect().width > 8))).toBe(true);
    expect(await page.locator('.phrase-answer .hint-word').evaluateAll(words =>
      words.length > 0 && words.every(word => word.getClientRects().length === 1))).toBe(true);
    expect(await page.locator('.phrase-answer .slot').evaluateAll(slots =>
      slots.every(slot => slot.parentElement.classList.contains('hint-word') &&
        slot.parentElement.getClientRects().length === 1))).toBe(true);
    expect(await page.locator('.recall-controls').evaluate(controls => {
      const button = controls.querySelector('button:last-child');
      const frame = controls.closest('.recall-prompt');
      return frame.getBoundingClientRect().bottom - button.getBoundingClientRect().bottom >= 4;
    })).toBe(true);
    expect(await page.locator('.recall-controls > button').last().evaluate(button =>
      Math.abs(button.getBoundingClientRect().width - button.parentElement.clientWidth +
        parseFloat(getComputedStyle(button.parentElement).paddingLeft) +
        parseFloat(getComputedStyle(button.parentElement).paddingRight)) <= 1)).toBe(true);

    await lesson.button('英文を見る').click();
    await expect(page.locator('.phrase-answer .frame')).toBeVisible();
    if (width === 320) {
      await lesson.button('やめる').click();
      await page.locator('.unit-link').first().click();
      await page.getByRole('button', { name: 'パート1を始める' }).first().click();
    }
  }
});
