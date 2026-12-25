import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, localDay, addDays, review, streak, summary, exportState, importState } from '../public/js/core/progress.js';

test('create state and local day use local calendar fields in Tokyo before 09:00', () => {
  assert.deepEqual(createState(), { version: 1, cards: {}, days: {}, settings: { rate: 0.9, dailyGoal: 10 } });
  const oldTZ = process.env.TZ;
  try {
    process.env.TZ = 'Asia/Tokyo';
    assert.equal(localDay(new Date('2026-12-25T23:30:00Z')), '2026-12-26');
  } finally {
    if (oldTZ === undefined) delete process.env.TZ;
    else process.env.TZ = oldTZ;
  }
});

test('addDays crosses calendar boundaries', () => {
  assert.equal(addDays('2024-02-28', 1), '2024-02-29');
  assert.equal(addDays('2024-12-31', 1), '2025-01-01');
  assert.equal(addDays('2025-01-01', -1), '2024-12-31');
});

test('review updates Leitner scheduling and day counts immutably', () => {
  const initial = createState();
  const d1 = review(initial, 'x', 'good', { now: new Date('2026-12-26T01:00:00Z') });
  assert.equal(initial.cards.x, undefined);
  assert.deepEqual(d1.cards.x, { box: 1, dueDay: '2026-12-27', reps: 1, lapses: 0 });
  const d2 = review(d1, 'x', 'easy', { now: new Date('2026-12-26T01:00:00Z'), spoken: true });
  assert.deepEqual(d2.cards.x, { box: 1, dueDay: '2026-12-27', reps: 2, lapses: 0 });
  assert.deepEqual(d2.days['2026-12-26'], { reviews: 2, speaking: 1 });
  const again = review(d2, 'x', 'again', { now: new Date('2026-12-26T01:00:00Z') });
  assert.deepEqual(again.cards.x, { box: 0, dueDay: '2026-12-26', reps: 3, lapses: 1 });
  assert.throws(() => review(initial, 'x', 'bad', { now: new Date() }));
});

test('early reviews keep the existing box and due day except again', () => {
  const state = createState();
  state.cards.x = { box: 2, dueDay: '2026-12-30', reps: 4, lapses: 1 };
  const good = review(state, 'x', 'good', { now: new Date('2026-12-26T12:00:00Z') });
  assert.deepEqual(good.cards.x, { box: 2, dueDay: '2026-12-30', reps: 5, lapses: 1 });
  const again = review(state, 'x', 'again', { now: new Date('2026-12-26T12:00:00Z') });
  assert.deepEqual(again.cards.x, { box: 0, dueDay: '2026-12-26', reps: 5, lapses: 2 });
});

test('streak and summary count active days and due cards', () => {
  let s = createState();
  s = review(s, 'a', 'again', { now: new Date('2026-12-25T12:00:00Z') });
  s = review(s, 'b', 'again', { now: new Date('2026-12-26T12:00:00Z') });
  assert.equal(streak(s, '2026-12-26'), 2);
  assert.equal(streak(s, '2026-12-27'), 2);
  assert.deepEqual(summary(s, ['a', 'b', 'c'], '2026-12-26'), { total: 3, started: 2, mastered: 0, due: 2, todayReviews: 1, streak: 2 });
});

test('import/export validates untrusted state and strips unknown keys', () => {
  const state = createState();
  state.cards.a = { box: 5, dueDay: '2026-12-26', reps: 4, lapses: 0, extra: true };
  const parsed = importState(exportState(state));
  assert.equal(parsed.ok, true);
  assert.deepEqual(parsed.state.cards.a, { box: 5, dueDay: '2026-12-26', reps: 4, lapses: 0 });
  for (const value of ['{', 'null', '[]', JSON.stringify({ ...state, version: 2 }), JSON.stringify({ ...state, cards: { a: { box: 8, dueDay: '2026-02-30', reps: 0, lapses: 0 } } }), JSON.stringify({ ...state, days: { '2026-12-26': { reviews: -1, speaking: 0 } } }), JSON.stringify({ ...state, settings: { rate: 1.6, dailyGoal: 10 } }), JSON.stringify({ ...state, cards: JSON.parse('{"__proto__":{"box":1}}') })]) {
    assert.equal(importState(value).ok, false, value);
  }
});

test('import accepts the inclusive speaking rate range from 0.5 to 1.5', () => {
  const state = createState();
  for (const rate of [0.5, 1, 1.5]) {
    const parsed = importState(JSON.stringify({ ...state, settings: { rate, dailyGoal: 10 } }));
    assert.equal(parsed.ok, true, `rate ${rate}`);
  }
  for (const rate of [0, 0.49, 1.51]) {
    assert.equal(importState(JSON.stringify({ ...state, settings: { rate, dailyGoal: 10 } })).ok, false, `rate ${rate}`);
  }
});
