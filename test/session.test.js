import test from 'node:test';
import assert from 'node:assert/strict';
import { buildExtraSession, buildSession } from '../public/js/core/session.js';
import { createState } from '../public/js/core/progress.js';

test('session orders due started cards before unstarted curriculum cards without duplicates', () => {
  const state = createState();
  state.cards = {
    late: { box: 1, dueDay: '2026-12-25', reps: 1, lapses: 0 },
    early: { box: 2, dueDay: '2026-12-20', reps: 2, lapses: 0 },
    future: { box: 2, dueDay: '2026-12-30', reps: 2, lapses: 0 }
  };
  const cards = [{id:'u1'}, {id:'late'}, {id:'early'}, {id:'u2'}, {id:'early'}, {id:'future'}];
  assert.deepEqual(buildSession({ cards, state, today: '2026-12-26', size: 5, rng: () => 0.5 }), ['early','late','u1','u2']);
});

test('ties use rng and sessions return available cards only', () => {
  const state = createState();
  state.cards = {
    a: { box: 1, dueDay: '2026-12-25', reps: 1, lapses: 0 },
    b: { box: 1, dueDay: '2026-12-25', reps: 1, lapses: 0 }
  };
  assert.deepEqual(buildSession({ cards: [{id:'a'}, {id:'b'}], state, today: '2026-12-26', size: 9, rng: () => 0 }), ['a','b']);
  assert.deepEqual(buildSession({ cards: [{id:'x'}], state, today: '2026-12-26', size: 1, rng: () => 0 }), ['x']);
});

test('extra practice returns due soonest cards when ordinary session is empty', () => {
  const state = createState();
  state.cards = {
    later: { box: 1, dueDay: '2027-01-04', reps: 1, lapses: 0 },
    soon: { box: 1, dueDay: '2026-12-28', reps: 1, lapses: 0 },
    soon2: { box: 1, dueDay: '2026-12-29', reps: 1, lapses: 0 }
  };
  assert.deepEqual(buildExtraSession([{ id: 'later' }, { id: 'soon' }, { id: 'soon2' }], state, 2), ['soon', 'soon2']);
});

test('extra practice moves recent cards to the end and fills the requested size', () => {
  const cards = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];
  const state = createState();
  state.cards = Object.fromEntries(cards.map(card => [card.id,
    { box: 1, dueDay: '2026-12-25', reps: 1, lapses: 0 }]));
  assert.deepEqual(buildExtraSession(cards, state, 3), ['a', 'b', 'c']);
  assert.deepEqual(buildExtraSession(cards, state, 3, ['a', 'b']), ['c', 'd', 'a']);
  assert.deepEqual(buildExtraSession(cards.slice(0, 2), state, 5, ['a']), ['b', 'a']);
});
