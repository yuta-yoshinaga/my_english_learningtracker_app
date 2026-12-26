import { expect, test } from './support.js';

test.beforeEach(({ isMobile }) => { test.skip(!isMobile, 'iPhone behaviour'); });

test('every take is heard and the browser recognizer never starts', async ({ page, lesson }) => {
  for (let card = 1; card <= 3; card += 1) {
    await expect(page.getByText(new RegExp(`^${card} / `))).toBeVisible();
    await lesson.take();
    await expect(page.getByText('聞こえた英文: I think chat')).toBeVisible();
    await expect(lesson.ratings).toHaveCount(1);
    await expect(page.getByRole('button', { name: '自分の声を聞く' })).toBeVisible();
    await lesson.expectControlsToFit();
    await lesson.rate('できた');
  }
  expect(lesson.api.calls).toEqual(Array(3).fill('/api/transcribe'));
  expect(await lesson.recognitions()).toBe(0);
  expect(await lesson.liveTracks()).toBe(0);
});

test('a phrase take can be redone before stop and while its transcript is pending', async ({ page, lesson }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const row = page.locator('.speech-speak-row');
  const primary = lesson.button('話す');
  await expect.poll(async () => {
    const [rowBox, buttonBox] = await Promise.all([row.boundingBox(), primary.boundingBox()]);
    return Math.abs(rowBox.width - buttonBox.width);
  }).toBeLessThanOrEqual(1);
  await lesson.expectControlsToFit();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await lesson.button('話す').click();
  await expect(page.getByText('どうぞ、話してください')).toBeVisible();
  await expect(lesson.button('やり直す')).toBeVisible();
  const [redoBox, stopBox] = await Promise.all([
    lesson.button('やり直す').boundingBox(), lesson.button('止める').boundingBox()
  ]);
  expect(Math.abs(redoBox.height - stopBox.height)).toBeLessThanOrEqual(1);
  await lesson.expectControlsToFit();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await lesson.button('やり直す').click();
  await expect(page.getByText('どうぞ、話してください')).toBeVisible();
  await expect.poll(lesson.liveTracks).toBe(1);
  await lesson.button('止める').click();
  await expect(page.getByText('聞こえた英文: I think chat works better')).toBeVisible();
  expect(lesson.api.calls).toEqual(['/api/transcribe']);
  expect(await lesson.liveTracks()).toBe(0);

  await lesson.rate('できた');
  await lesson.button('話す').click();
  await expect(lesson.button('やり直す')).toBeVisible();
  lesson.api.delay = 500;
  lesson.api.text = 'stale transcript must not appear';
  await lesson.button('止める').click();
  await expect(lesson.button('やり直す')).toBeVisible();
  await lesson.button('やり直す').click();
  lesson.api.delay = 0;
  lesson.api.text = 'fresh transcript';
  await expect(page.getByText('どうぞ、話してください')).toBeVisible();
  await lesson.button('止める').click();
  await expect(page.getByText('聞こえた英文: fresh transcript')).toBeVisible();
  await expect(page.getByText('stale transcript must not appear')).toHaveCount(0);
  expect(await lesson.liveTracks()).toBe(0);
  expect(lesson.api.calls).toEqual(['/api/transcribe', '/api/transcribe', '/api/transcribe']);
});

test('failures explain themselves and leave speaking usable', async ({ page, lesson }) => {
  for (const [change, message] of [
    [{ offline: true }, '通信できませんでした'],
    [{ offline: false, status: 429 }, '短い間に使いすぎました'],
    [{ status: 502 }, '文字にできませんでした'],
    [{ status: 200, text: '' }, '音声が聞こえませんでした']
  ]) {
    Object.assign(lesson.api, change);
    await lesson.take();
    await expect(page.getByText(message)).toBeVisible();
    await lesson.expectControlsToFit();
  }
  lesson.api.text = 'Now it works';
  await lesson.take();
  await expect(page.getByText('聞こえた英文: Now it works')).toBeVisible();
});

test('a cancelled take is dropped and leaving turns the microphone off', async ({ page, lesson }) => {
  lesson.api.delay = 600;
  await lesson.take();
  await lesson.button('中止').click();
  await page.waitForTimeout(900);
  await expect(lesson.ratings).toHaveCount(0);
  await page.evaluate(() => { window.fake.permissionDelay = 300; });
  await lesson.button('話す').click();
  await lesson.button('やめる').click();
  await expect.poll(() => page.evaluate(() => window.fake.tracks.length)).toBe(2);
  await expect.poll(lesson.liveTracks).toBe(0);
});

test('a plain recording replaces a take, keeps one microphone and is not sent', async ({ page, lesson }) => {
  await lesson.button('話す').click();
  await expect(page.getByText('どうぞ、話してください')).toBeVisible();
  await lesson.button('録音する').click();
  await expect(page.getByText('録音中です')).toBeVisible();
  expect(await lesson.liveTracks()).toBe(1);
  await lesson.button('録音を止める').click();
  await expect(page.getByText('録音しました')).toBeVisible();
  expect(await lesson.liveTracks()).toBe(0);
  expect(lesson.api.calls).toEqual([]);
});

test.describe('without a saved passcode', () => {
  test.use({ passcode: '' });
  test('speaking asks for it before opening the microphone', async ({ page, lesson }) => {
    await lesson.button('話す').click();
    const field = page.getByLabel('合言葉');
    await expect(field).toBeVisible();
    await lesson.expectControlsToFit();
    expect(await page.evaluate(() => window.fake.tracks.length)).toBe(0);
    await field.fill('bad');
    await lesson.button('保存').click();
    await expect(page.getByText('合言葉が違います')).toBeVisible();
    await field.fill('Good');
    await lesson.button('保存').click();
    await expect(page.getByText('合言葉を保存しました')).toBeVisible();
    await lesson.take();
    await expect(lesson.ratings).toBeVisible();
  });
});

test.describe('with a passcode that was changed', () => {
  test.use({ passcode: 'old' });
  test('the form comes back', async ({ page, lesson }) => {
    await lesson.take();
    await expect(page.getByText('合言葉が違います')).toBeVisible();
    await expect(page.getByLabel('合言葉')).toBeVisible();
    await lesson.expectControlsToFit();
  });
});
