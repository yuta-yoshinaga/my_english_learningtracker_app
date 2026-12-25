import test from 'node:test';
import assert from 'node:assert/strict';
import { UNITS, ALL_CARDS, findCard } from '../public/js/content/index.js';
import { validateUnits } from '../public/js/content/validate.js';
import { matchesPattern, gradeComposition, acceptedPatterns } from '../public/js/core/grade.js';

test('course units have the required order, counts, stable ids, and matching content', () => {
  assert.deepEqual(validateUnits(UNITS), []);
  assert.deepEqual(UNITS.map(unit => unit.id), [
    'opinion', 'benefits', 'reason', 'feeling', 'story', 'condition',
    'comparison', 'facts', 'examples', 'conclusion', 'rescue'
  ]);
  assert.equal(UNITS.length, 11);
  assert.equal(ALL_CARDS.length, 121);
  assert.equal(findCard('opinion-p1'), ALL_CARDS[0]);
  assert.equal(findCard('missing-card'), undefined);
  const ids = ALL_CARDS.map(card => card.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const unit of UNITS) {
    assert.equal(unit.cards.length, 11);
    assert.equal(unit.cards.filter(card => card.kind === 'phrase').length, 8);
    assert.equal(unit.cards.filter(card => card.kind === 'talk').length, 3);
    for (const card of unit.cards) {
      if (card.kind === 'phrase') {
        assert.ok(card.patterns.some(pattern => matchesPattern(card.en, pattern)), card.id);
        assert.ok(card.en.trim().split(/\s+/).length >= 4 && card.en.trim().split(/\s+/).length <= 14, card.id);
        assert.doesNotMatch(card.en, /\b(?:let us|that is why|it is like)\b/i, card.id);
        assert.doesNotMatch(card.en, /\d|\b(?:zero|one|two|three|four|five|six|seven|eight|nine|ten)\b/i, card.id);
      } else for (const model of card.models) assert.ok(card.patterns.some(pattern => matchesPattern(model, pattern)), `${card.id}: ${model}`);
    }
  }
  assert.equal(new Set(UNITS.map(unit => unit.goalJa)).size, UNITS.length);
  assert.equal(new Set(UNITS.map(unit => unit.tipJa)).size, UNITS.length);
  const talkStarters = UNITS.flatMap(unit => unit.cards.filter(card => card.kind === 'talk').map(card => card.starters.join('|')));
  assert.equal(new Set(talkStarters).size, talkStarters.length);
});

test('validator catches duplicate ids, unmatched models, and missing fields', () => {
  const duplicate = structuredClone(UNITS.slice(0, 1));
  duplicate[0].cards[1].id = duplicate[0].cards[0].id;
  assert.ok(validateUnits(duplicate).some(error => error.includes('duplicate id')));
  const unmatched = structuredClone(UNITS.slice(0, 1));
  unmatched[0].cards.find(card => card.kind === 'talk').models[0] = 'The weather is nice today.';
  assert.ok(validateUnits(unmatched).some(error => error.includes('does not match a pattern')));
  const missing = structuredClone(UNITS.slice(0, 1));
  delete missing[0].titleJa;
  assert.ok(validateUnits(missing).some(error => error.includes('titleJa: required')));
});

test('every talk frame and starter filled with plain words is accepted', () => {
  for (const unit of UNITS) for (const card of unit.cards.filter(item => item.kind === 'talk')) {
    const patterns = acceptedPatterns(card, unit);
    for (const frame of unit.frames) {
      const answer = frame.en.replace(/___|\.\.\./g, 'simple words');
      assert.equal(gradeComposition(answer, { patterns }).verdict, 'great', `${card.id}: ${frame.en}`);
    }
    for (const starter of card.starters) {
      const answer = starter.replace(/___|\.\.\./g, 'simple words');
      assert.equal(gradeComposition(answer, { patterns }).verdict, 'great', `${card.id}: ${starter}`);
    }
  }
});

test('every talk model is accepted and unrelated fragments are rejected', () => {
  for (const unit of UNITS) for (const card of unit.cards.filter(item => item.kind === 'talk')) {
    const patterns = acceptedPatterns(card, unit);
    for (const model of card.models) {
      assert.equal(gradeComposition(model, { patterns, models: card.models }).patternUsed, true, `${card.id}: ${model}`);
    }
    assert.equal(gradeComposition('Bananas yellow.', { patterns }).patternUsed, false, card.id);
    assert.ok(!card.patterns.some(pattern => /^\s*(?:\*\s*)+(?:is|are|was|were)?\s*\*?\s*$/i.test(pattern)), card.id);
  }
});

test('validator rejects duplicate Japanese and English phrases', () => {
  const units = structuredClone(UNITS.slice(0, 1));
  units[0].cards[1].ja = units[0].cards[0].ja;
  units[0].cards[1].en = units[0].cards[0].en;
  assert.ok(validateUnits(units).some(error => error.includes('duplicate Japanese')));
  assert.ok(validateUnits(units).some(error => error.includes('duplicate English')));
});
