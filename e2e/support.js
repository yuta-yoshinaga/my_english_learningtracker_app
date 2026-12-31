import { expect, test as base } from '@playwright/test';

/** Replace microphone, recorder and recognizer: test browsers have none, and tests must not need one. */
function fakeMedia() {
  window.fake = { tracks: [], recognitions: 0, permissionDelay: 10 };
  const media = { getUserMedia: () => new Promise(resolve => {
    setTimeout(() => {
      const track = { live: true, stop() { this.live = false; } };
      window.fake.tracks.push(track);
      resolve({ getTracks: () => [track] });
    }, window.fake.permissionDelay);
  }) };
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: media });
  window.MediaRecorder = class {
    static isTypeSupported(type) { return type === 'audio/mp4'; }
    constructor() { this.mimeType = 'audio/mp4'; }
    start() {}
    stop() {
      setTimeout(() => {
        this.ondataavailable?.({ data: new Blob(['voice'], { type: 'audio/mp4' }) });
        this.onstop?.();
      }, 10);
    }
  };
  window.SpeechRecognition = class {
    start() {
      window.fake.recognitions += 1;
      setTimeout(() => this.onstart?.({}), 10);
      setTimeout(() => {
        const row = [{ transcript: 'I think chat works better' }];
        row.isFinal = true;
        this.onresult?.({ results: [row] });
        this.onend?.({});
      }, 100);
    }
    stop() {}
    abort() {}
  };
  window.webkitSpeechRecognition = window.SpeechRecognition;
}

/** `lesson` is an open lesson; `lesson.api` steers and records the calls to the speech API. */
export const test = base.extend({
  passcode: ['good', { option: true }],
  // What the browser already has in localStorage when the page opens.
  storageState: ({ passcode, baseURL }, use) => use({ cookies: [], origins: passcode
    ? [{ origin: baseURL, localStorage: [{ name: 'english-tracker-passcode-v1', value: passcode }] }] : [] }),
  lesson: async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', error => errors.push(String(error)));
    page.on('console', message => {
      if (/Content.Security.Policy|Refused to/i.test(message.text())) errors.push(message.text());
    });
    const api = { calls: [], text: 'I think chat works better', status: 200, offline: false, delay: 0,
      feedback: { answered: true, mistakes: [], corrected: 'I think chat works better.', comment: '伝わります。' } };
    await page.addInitScript(fakeMedia);
    await page.route('**/api/**', async route => {
      const request = route.request();
      api.calls.push(new URL(request.url()).pathname);
      if (api.offline) return route.abort();
      if (request.headers()['x-passcode'] !== 'good') return route.fulfill({ status: 401, json: {} });
      if (request.url().endsWith('/check')) return route.fulfill({ status: 204 });
      if (api.delay) await new Promise(resolve => setTimeout(resolve, api.delay));
      // The page may have cancelled the request meanwhile.
      if (request.url().endsWith('/feedback')) return route.fulfill({ status: api.status, json: api.feedback }).catch(() => {});
      return route.fulfill({ status: api.status, json: { text: api.text } }).catch(() => {});
    });
    await page.goto('/');
    await page.getByRole('button', { name: '今日のレッスンを始める' }).click();
    const button = name => page.getByRole('button', { name, exact: true });
    await use({
      api, button,
      ratings: page.locator('.rating-row'),
      rate: name => page.locator('.rating-button', { hasText: name }).click(),
      async take() {
        await button('話す').click();
        await expect(page.getByText('どうぞ、話してください')).toBeVisible();
        await button('止める').click();
      },
      liveTracks: () => page.evaluate(() => window.fake.tracks.filter(track => track.live).length),
      recognitions: () => page.evaluate(() => window.fake.recognitions),
      /** Every control at the bottom is inside the window and none is cut off or covered by another. */
      expectControlsToFit: () => expect.poll(() => page.evaluate(() => {
        const boxes = [...document.querySelectorAll('.bottom-zone button, .bottom-zone input')].filter(item => item.offsetParent)
          .map(item => ({ item, name: item.textContent || item.tagName, box: item.getBoundingClientRect() }));
        if (!boxes.length) return ['no controls'];
        return boxes.filter(({ item, box }, index) => box.left < 0 || box.top < 0
          || box.right > innerWidth + 1 || box.bottom > innerHeight + 1 || item.scrollWidth > item.clientWidth + 1
          || boxes.some((other, at) => at > index && box.left < other.box.right - 1 && other.box.left < box.right - 1
            && box.top < other.box.bottom - 1 && other.box.top < box.bottom - 1)).map(({ name }) => name);
      })).toEqual([])
    });
    expect(errors).toEqual([]);
  }
});

export { expect };
