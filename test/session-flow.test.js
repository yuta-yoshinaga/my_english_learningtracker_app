import test from 'node:test';
import assert from 'node:assert/strict';
import { createSessionFlow } from '../public/js/core/session-flow.js';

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
