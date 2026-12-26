import test from 'node:test';
import assert from 'node:assert/strict';
import { AUDIO_RESET_KEY, createAudioReset, isIOS } from '../public/js/core/audio-reset.js';

function memoryStorage(initial = null) {
  const values = new Map(initial === null ? [] : [[AUDIO_RESET_KEY, initial]]);
  return { values, getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
}

test('reset loop guard blocks a second reset after a deaf reset reload', () => {
  const storage = memoryStorage();
  const before = createAudioReset({ storage });
  before.resetStarted();
  before.attempt();
  const afterReload = createAudioReset({ storage });
  afterReload.attempt();
  afterReload.deaf();
  assert.equal(afterReload.canOfferReset(), true);
  afterReload.resetStarted();
  const thirdPage = createAudioReset({ storage });
  thirdPage.attempt();
  thirdPage.deaf();
  assert.equal(thirdPage.canOfferReset(), false);
  assert.equal(thirdPage.state().helped, false);
  assert.equal(thirdPage.shouldReloadAfterRating(true), false);
});

test('reset loop guard needs two consecutive reset pages with a deaf first attempt', () => {
  const storage = memoryStorage();
  const first = createAudioReset({ storage });
  first.resetStarted();
  first.attempt();
  first.deaf();
  assert.equal(first.canOfferReset(), true);
  const second = createAudioReset({ storage });
  second.resetStarted();
  second.attempt();
  second.deaf();
  assert.equal(second.canOfferReset(), false);
});

test('later deaf attempts require fresh page only after an earlier result', () => {
  const reset = createAudioReset({ storage: memoryStorage() });
  reset.attempt();
  reset.deaf();
  assert.equal(reset.state().needsFreshPage, false);
  reset.result();
  reset.attempt();
  reset.deaf();
  assert.equal(reset.state().needsFreshPage, true);
});

test('successful audio clears loop guard and enables a pending fresh page', () => {
  const storage = memoryStorage(JSON.stringify({ resets: 1, helped: null, needsFreshPage: true }));
  const reset = createAudioReset({ storage });
  assert.equal(reset.shouldReloadAfterRating(true), true);
  reset.result();
  assert.equal(reset.state().helped, true);
  assert.equal(reset.shouldReloadAfterRating(true), true);
  assert.equal(reset.shouldReloadAfterRating(false), false);
});

test('deaf audio after a prior success requests a fresh page; two successes clear it', () => {
  const storage = memoryStorage();
  const reset = createAudioReset({ storage });
  reset.result();
  reset.attempt();
  reset.deaf();
  reset.attempt();
  reset.deaf();
  assert.equal(reset.state().needsFreshPage, true);
  assert.equal(reset.shouldReloadAfterRating(true), true);
  reset.result();
  reset.result();
  assert.equal(reset.state().needsFreshPage, false);
});

test('corrupt and throwing storage remain usable', () => {
  const corrupt = createAudioReset({ storage: memoryStorage('{bad') });
  assert.equal(corrupt.state().resets, 0);
  const broken = createAudioReset({ storage: { getItem() { throw Error(); }, setItem() { throw Error(); } } });
  broken.resetStarted();
  broken.attempt();
  broken.deaf();
  assert.equal(broken.canOfferReset(), true);
});

test('iOS detection uses device user agent or touch MacIntel platform', () => {
  assert.equal(isIOS({ userAgent: 'Mozilla iPhone', platform: 'x', maxTouchPoints: 0 }), true);
  assert.equal(isIOS({ userAgent: 'Mozilla', platform: 'MacIntel', maxTouchPoints: 2 }), true);
  assert.equal(isIOS({ userAgent: 'Mozilla', platform: 'MacIntel', maxTouchPoints: 0 }), false);
  assert.equal(isIOS({ userAgent: 'Mozilla Chrome', platform: 'Linux', maxTouchPoints: 5 }), false);
});

test('a non-iOS browser never requests an automatic reload across twenty successful cards', () => {
  const reset = createAudioReset({ storage: memoryStorage() });
  let reloads = 0;
  for (let card = 0; card < 20; card += 1) {
    reset.result();
    if (isIOS({ userAgent: 'Chrome', platform: 'Linux', maxTouchPoints: 5 })
      && reset.shouldReloadAfterRating(true) && reset.shouldStartAutomaticReload()) reloads += 1;
  }
  assert.equal(reloads, 0);
});

test('one automatic reload is skipped after each ten completed automatic reloads', () => {
  const reset = createAudioReset({ storage: memoryStorage() });
  for (let count = 0; count < 10; count += 1) reset.resetStarted(true);
  assert.equal(reset.shouldStartAutomaticReload(), false);
  assert.equal(reset.shouldStartAutomaticReload(), true);
});

test('a reset page where recognition never starts counts once toward the loop guard', () => {
  const storage = memoryStorage();
  for (const offered of [true, false]) {
    createAudioReset({ storage }).resetStarted();
    const page = createAudioReset({ storage });
    page.deaf();
    page.deaf();
    assert.equal(page.canOfferReset(), offered);
  }
});

test('a deaf session after a success on the page does not count against the reset', () => {
  const storage = memoryStorage();
  createAudioReset({ storage }).resetStarted();
  const page = createAudioReset({ storage });
  page.attempt();
  page.result();
  page.deaf();
  assert.equal(page.state().helped, true);
  assert.equal(page.state().needsFreshPage, true);
});

test('loop guard and skip counters work when storage cannot be read', () => {
  const reset = createAudioReset({ storage: { getItem() { throw Error(); }, setItem() {} } });
  assert.equal(reset.state().automaticReloads, 0);
  assert.equal(reset.state().deafResetPages, 0);
});

test('a page whose first try was not deaf breaks the run of failed resets', () => {
  const storage = memoryStorage();
  const resetPage = () => {
    createAudioReset({ storage }).resetStarted();
    return createAudioReset({ storage });
  };
  const first = resetPage();
  first.attempt();
  first.deaf();
  const second = resetPage();
  second.attempt();
  second.attempt();
  second.deaf();
  const third = resetPage();
  third.attempt();
  third.deaf();
  assert.equal(third.canOfferReset(), true);
});
