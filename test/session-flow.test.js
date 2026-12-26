import test from 'node:test';
import assert from 'node:assert/strict';
import { createSessionFlow, readSessionSnapshot, restoreSessionFlow, writeSessionSnapshot }
  from '../public/js/core/session-flow.js';
import { ALL_CARDS } from '../public/js/content/index.js';

test('session requeues again once and tracks remaining position', () => {
  const flow = createSessionFlow(['a', 'b']);
  assert.equal(flow.current(), 'a');
  assert.deepEqual(flow.position(), { index: 1, total: 2 });
  assert.equal(flow.rate('again', 'a'), true);
  assert.equal(flow.rate('good', 'a'), false);
  assert.equal(flow.current(), 'b');
  assert.deepEqual(flow.position(), { index: 2, total: 3 });
  assert.equal(flow.rate('good', 'b'), true);
  assert.equal(flow.current(), 'a');
  assert.deepEqual(flow.position(), { index: 3, total: 3 });
  assert.equal(flow.rate('again', 'a'), true);
  assert.equal(flow.finished(), true);
  assert.deepEqual(flow.results(), { again: 2, good: 1, easy: 0, uniqueCards: 2 });
  assert.equal(flow.results().uniqueCards, 2);
});

test('session rejects a stale presentation id', () => {
  const flow = createSessionFlow(['a', 'b']);
  assert.equal(flow.rate('good', 'wrong'), false);
  assert.equal(flow.current(), 'a');
});

test('two quick ratings for one rendered card advance the flow once', () => {
  const flow = createSessionFlow(['a', 'b']);
  assert.equal(flow.rate('good', 'a'), true);
  assert.equal(flow.rate('good', 'a'), false);
  assert.equal(flow.current(), 'b');
  assert.deepEqual(flow.results(), { again: 0, good: 1, easy: 0, uniqueCards: 1 });
});

test('session snapshot restores queue, counts, and presentation position', () => {
  const flow = createSessionFlow(['a', 'b']);
  flow.rate('again', 'a');
  flow.rate('good', 'b');
  const restored = restoreSessionFlow(flow.snapshot(), ['a', 'b']);
  assert.ok(restored);
  assert.equal(restored.current(), 'a');
  assert.deepEqual(restored.position(), flow.position());
  assert.deepEqual(restored.results(), flow.results());
});

test('session restore rejects tampered and expired snapshots', () => {
  const flow = createSessionFlow(['a', 'b']);
  const snapshot = flow.snapshot();
  assert.equal(restoreSessionFlow({ ...snapshot, active: 'unknown' }, ['a', 'b']), null);
  assert.equal(restoreSessionFlow({ ...snapshot, createdAt: Date.now() - 600001 }, ['a', 'b']), null);
});


test('session snapshot is consumed and storage failures are safe', () => {
  const data = new Map();
  const storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key) };
  const flow = createSessionFlow(['a', 'b']);
  assert.equal(writeSessionSnapshot(flow, storage, [{ ms: 1, name: 'tap', detail: {} }]), true);
  const restored = readSessionSnapshot(storage, ['a', 'b']);
  assert.ok(restored?.flow);
  assert.equal(restored.events.length, 1);
  assert.equal(data.size, 0);
  const blocked = { setItem() { throw Error('blocked'); }, getItem() { throw Error('blocked'); } };
  assert.equal(writeSessionSnapshot(flow, blocked), false);
  assert.equal(readSessionSnapshot(blocked, ['a', 'b']), null);
});

test('restores a ten card session when the caller validates against the full catalog', () => {
  const knownIds = ALL_CARDS.map(card => card.id);
  const sessionIds = knownIds.slice(30, 40);
  const flow = createSessionFlow(sessionIds);
  flow.rate('again', sessionIds[0]);
  flow.rate('good', sessionIds[1]);
  const data = new Map();
  const storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key) };
  assert.equal(writeSessionSnapshot(flow, storage), true);
  const restored = readSessionSnapshot(storage, knownIds);
  assert.ok(restored);
  assert.equal(restored.flow.current(), flow.current());
  assert.deepEqual(restored.flow.position(), flow.position());
  assert.deepEqual(restored.flow.results(), flow.results());
  assert.deepEqual(restored.flow.snapshot().queue, flow.snapshot().queue);
});

test('snapshot card IDs must be unique known IDs and stay within the session limit', () => {
  const flow = createSessionFlow(['a', 'b']);
  const snapshot = flow.snapshot();
  assert.equal(restoreSessionFlow({ ...snapshot, ids: ['a', 'unknown'] }, ['a', 'b']), null);
  assert.equal(restoreSessionFlow({ ...snapshot, ids: ['a', 'a'] }, ['a', 'b']), null);
  assert.equal(restoreSessionFlow({ ...snapshot, ids: Array(61).fill('a') }, ['a', 'b']), null);
});
