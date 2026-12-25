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

test('two stores update from shared storage and report persistence failures', () => {
  const backing = storage();
  const first = createStore({ getStorage: () => backing, onWarning() {} });
  const second = createStore({ getStorage: () => backing, onWarning() {} });
  assert.equal(first.save({ version: 1, cards: {}, days: {}, settings: { rate: 1, dailyGoal: 10 } }), true);
  assert.equal(second.update(state => ({ ...state, settings: { ...state.settings, rate: 1.2 } })), true);
  assert.equal(first.update(state => ({ ...state, settings: { ...state.settings, dailyGoal: 20 } })), true);
  assert.equal(second.refresh().settings.dailyGoal, 20);
  assert.equal(second.get().settings.rate, 1.2);
  const broken = createStore({ getStorage: () => ({ getItem() { throw Error(); }, setItem() { throw Error(); } }), onWarning() {} });
  assert.equal(broken.save(broken.get()), false);
  assert.equal(broken.replace(JSON.stringify(broken.get())).saved, false);
});

test('update keeps its in-memory state when the stored value is missing or invalid', () => {
  const backing = storage();
  const store = createStore({ getStorage: () => backing, onWarning() {} });
  const local = { version: 1, cards: {}, days: {}, settings: { rate: 1.1, dailyGoal: 12 } };
  assert.equal(store.save(local), true);
  backing.data.delete('english-tracker-state-v1');
  assert.equal(store.update(state => state), true);
  assert.equal(store.get().settings.rate, 1.1);
  backing.data.set('english-tracker-state-v1', '{broken');
  assert.equal(store.update(state => state), true);
  assert.equal(store.get().settings.dailyGoal, 12);
});

test('failed saves keep newer memory as the base until persistence recovers', () => {
  const data = new Map([['english-tracker-state-v1', JSON.stringify({ version: 1, cards: {}, days: {}, settings: { rate: 1, dailyGoal: 10 } })]]);
  let canWrite = false;
  const backing = { getItem: key => data.get(key) ?? null, setItem(key, value) {
    if (!canWrite) throw Error('quota');
    data.set(key, value);
  } };
  const store = createStore({ getStorage: () => backing, onWarning() {} });
  assert.equal(store.update(state => ({ ...state, settings: { ...state.settings, dailyGoal: 27 } })), false);
  assert.equal(store.refresh().settings.dailyGoal, 27);
  assert.equal(store.update(state => ({ ...state, settings: { ...state.settings, rate: 1.4 } })), false);
  assert.equal(store.get().settings.dailyGoal, 27);
  assert.equal(store.get().settings.rate, 1.4);
  canWrite = true;
  assert.equal(store.save(store.get()), true);
  data.set('english-tracker-state-v1', JSON.stringify({ version: 1, cards: {}, days: {}, settings: { rate: 1, dailyGoal: 5 } }));
  assert.equal(store.refresh().settings.dailyGoal, 5);
});
