import test from 'node:test';
import assert from 'node:assert/strict';
import { AUDIO_RESET_KEY, createAudioReset } from '../public/js/core/audio-reset.js';

function memoryStorage(initial = null) {
  const values = new Map(initial === null ? [] : [[AUDIO_RESET_KEY, initial]]);
  return { values, getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
}

test('reset loop guard blocks a second reset after a deaf reset reload', () => {
  const storage = memoryStorage();
  const before = createAudioReset({ storage });
  before.resetStarted();
  const afterReload = createAudioReset({ storage });
  afterReload.deaf();
  assert.equal(afterReload.canOfferReset(), false);
  assert.equal(afterReload.state().helped, false);
  assert.equal(afterReload.shouldReloadAfterRating(true), false);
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
  broken.deaf();
  assert.equal(broken.canOfferReset(), false);
});
