// What a phone has already saved must stay readable. A failure here means that progress would be lost: do not just
// change the expected values, see "Saved progress" in CLAUDE.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_CARDS } from '../public/js/content/index.js';
import { createStore } from '../public/js/store.js';
import { addDays, createState, exportState, importState, review } from '../public/js/core/progress.js';

const UNITS_RELEASED = ['opinion', 'benefits', 'reason', 'feeling', 'story', 'condition', 'comparison', 'facts', 'examples',
  'conclusion', 'rescue'];
const PARTS_RELEASED = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 't1', 't2', 't3'];
const BACKUP = '{"version":1,"cards":{"opinion-p1":{"box":3,"dueDay":"2027-01-09","reps":5,"lapses":1},'
  + '"rescue-t3":{"box":0,"dueDay":"2027-01-02","reps":1,"lapses":1}},'
  + '"days":{"2027-01-01":{"reviews":4,"speaking":3},"2027-01-02":{"reviews":2,"speaking":0}},'
  + '"settings":{"rate":0.8,"dailyGoal":25}}';

test('every released card id still exists, because progress is saved under it', () => {
  const ids = new Set(ALL_CARDS.map(card => card.id));
  const released = UNITS_RELEASED.flatMap(unit => PARTS_RELEASED.map(part => `${unit}-${part}`));
  assert.equal(released.length, 121);
  assert.deepEqual(released.filter(id => !ids.has(id)), []);
});

test('a version 1 backup is restored without losing anything', () => {
  const restored = importState(BACKUP);
  assert.equal(restored.ok, true, restored.error);
  assert.deepEqual(JSON.parse(exportState(restored.state)), JSON.parse(BACKUP));
});

test('progress saved by an earlier version is read from the same place in the browser', () => {
  const data = new Map([['english-tracker-state-v1', BACKUP]]);
  const warnings = [];
  const store = createStore({ getStorage: () => ({ getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) }),
    onWarning: message => warnings.push(message) });
  assert.deepEqual(store.get(), JSON.parse(BACKUP));
  assert.deepEqual(warnings, []);
});

test('whatever a review saves can be read again, up to the longest interval', () => {
  for (const rating of ['good', 'easy', 'again']) {
    let state = createState();
    let day = '2027-01-02';
    for (let step = 0; step < 12; step += 1) {
      state = review(state, 'opinion-p1', rating, { now: new Date(`${day}T12:00:00`), spoken: step % 2 === 0 });
      const read = importState(exportState(state));
      assert.equal(read.ok, true, `${rating}, review ${step + 1}: ${read.error}`);
      assert.deepEqual(read.state, state);
      day = addDays(state.cards['opinion-p1'].dueDay, 1);
    }
  }
});
