import test from 'node:test';
import assert from 'node:assert/strict';
import { UNITS } from '../public/js/content/index.js';
import { splitUnit, nextPart } from '../public/js/core/unit-parts.js';

test('splitUnit groups phrases then talks in batches of four without changing input', () => {
  const cards = [{ id: 'p1', kind: 'phrase' }, { id: 't1', kind: 'talk' },
    { id: 'p2', kind: 'phrase' }, { id: 't2', kind: 'talk' }, { id: 'p3', kind: 'phrase' }];
  const before = structuredClone(cards);
  assert.deepEqual(splitUnit(cards), [
    { number: 1, kind: 'phrase', cards: [cards[0], cards[2], cards[4]] },
    { number: 2, kind: 'talk', cards: [cards[1], cards[3]] }
  ]);
  assert.deepEqual(cards, before);
});

test('splitUnit handles empty and short groups', () => {
  assert.deepEqual(splitUnit([]), []);
  assert.deepEqual(splitUnit([{ id: 't', kind: 'talk' }]), [
    { number: 1, kind: 'talk', cards: [{ id: 't', kind: 'talk' }] }
  ]);
});

test('every unit card appears exactly once and every part has at most four cards', () => {
  for (const unit of UNITS) {
    const parts = splitUnit(unit.cards);
    const ids = parts.flatMap(part => part.cards.map(card => card.id));
    assert.deepEqual([...ids].sort(), unit.cards.map(card => card.id).sort());
    assert.equal(new Set(ids).size, unit.cards.length);
    assert.ok(parts.every(part => part.cards.length > 0 && part.cards.length <= 4));
  }
  assert.deepEqual(splitUnit(UNITS[0].cards).map(part => part.cards.length), [4, 4, 3]);
});

test('nextPart chooses first unfinished part and wraps to the first when complete', () => {
  const parts = splitUnit(UNITS[0].cards);
  const ids = parts.flatMap(part => part.cards.map(card => card.id));
  assert.equal(nextPart(parts, []).number, 1);
  assert.equal(nextPart(parts, ids.slice(0, 4)).number, 2);
  assert.equal(nextPart(parts, ids).number, 1);
});
