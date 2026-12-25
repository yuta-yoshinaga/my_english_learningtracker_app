import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../public/js/store.js';

function storage(seed = {}) {
  const data = new Map(Object.entries(seed));
  return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), data };
}

test('store obtains storage inside try and falls back to memory', () => {
  const warnings = [];
  const store = createStore({ getStorage() { throw Error(); }, onWarning: message => warnings.push(message) });
  store.save({ version: 1, cards: {}, days: {}, settings: { rate: 1, dailyGoal: 10 } });
  assert.equal(store.get().settings.rate, 1);
  assert.ok(warnings.length);
});

test('store warns accurately when corrupt backup write fails', () => {
  const warnings = [];
  const storageApi = { getItem: () => '{', setItem() { throw Error(); } };
  const store = createStore({ getStorage: () => storageApi, onWarning: message => warnings.push(message) });
  assert.equal(store.get().version, 1);
  assert.match(warnings.at(-1), /バックアップできません/);
  assert.doesNotMatch(warnings.at(-1), /バックアップしました/);
});

test('store saves cloned state and keeps export timestamp separately validated', () => {
  const backing = storage();
  const store = createStore({ getStorage: () => backing, onWarning() {} });
  const state = { version: 1, cards: {}, days: {}, settings: { rate: 1, dailyGoal: 10 } };
  store.save(state);
  state.settings.rate = 2;
  assert.equal(store.get().settings.rate, 1);
  store.get().settings.rate = 3;
  assert.equal(JSON.parse(backing.data.get('english-tracker-state-v1')).settings.rate, 1);
  store.markExported(123);
  assert.equal(store.lastExportedAt(), 123);
  backing.data.set('english-tracker-last-export-v1', 'Infinity');
  assert.equal(store.lastExportedAt(), null);
});
