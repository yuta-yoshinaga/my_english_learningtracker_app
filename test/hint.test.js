import test from 'node:test';
import assert from 'node:assert/strict';
import { hintParts } from '../public/js/core/hint.js';
import { matchPatternPositions } from '../public/js/core/grade.js';
import { ALL_CARDS } from '../public/js/content/index.js';

const gap = letters => ({ gap: letters });

const CASES = [
  ['pattern words stay, the rest is blank', 'I think chat works better for quick questions.', 'i think * works better for *',
    ['I think ', gap(4), ' works better for ', gap(5), ' ', gap(9), '.'],
    ['I think c', gap(3), ' works better for q', gap(4), ' q', gap(8), '.']],
  ['contractions in the pattern stay whole', "It's not about speed. It's about quality.", "it's not * it's *",
    ["It's not ", gap(5), ' ', gap(5), ". It's ", gap(5), ' ', gap(7), '.'],
    ["It's not a", gap(4), ' s', gap(4), ". It's a", gap(4), ' q', gap(6), '.']],
  ['a hidden contraction counts letters only and shows no apostrophe', "If it rains, let’s meet inside.", 'if *',
    ['If ', gap(2), ' ', gap(5), ', ', gap(4), ' ', gap(4), ' ', gap(6), '.'],
    ['If i', gap(1), ' r', gap(4), ', l', gap(3), ' m', gap(3), ' i', gap(5), '.']],
  ['a word of one letter has no blank left after its first letter', 'We can take a walk.', '* can *',
    [gap(2), ' can ', gap(4), ' ', gap(1), ' ', gap(4), '.'],
    ['W', gap(1), ' can t', gap(3), ' a w', gap(3), '.']],
  ['quotes and punctuation stay', 'I was like, “You made it!”', 'i was like *',
    ['I was like, “', gap(3), ' ', gap(4), ' ', gap(2), '!”'],
    ['I was like, “Y', gap(2), ' m', gap(3), ' i', gap(1), '!”']],
  ['without a matching pattern every word is blank', 'Good morning.', 'i think *',
    [gap(4), ' ', gap(7), '.'],
    ['G', gap(3), ' m', gap(6), '.']]
];

for (const [name, sentence, pattern, first, second] of CASES) {
  test(`hint: ${name}`, () => {
    assert.deepEqual(hintParts(sentence, pattern, 1), first);
    assert.deepEqual(hintParts(sentence, pattern, 2), second);
  });
}

test('hint: every phrase of the lessons still hides something at both levels', () => {
  const phrases = ALL_CARDS.filter(card => card.kind === 'phrase');
  assert.ok(phrases.length > 80);
  for (const card of phrases) {
    const pattern = card.patterns.find(item => matchPatternPositions(card.en, item) !== null);
    const [first, second] = [1, 2].map(level => hintParts(card.en, pattern, level));
    const hidden = parts => parts.reduce((sum, part) => sum + (part.gap ?? 0), 0);
    assert.ok(hidden(second) > 0, `${card.id}: level 2 gives the whole sentence away`);
    assert.ok(hidden(first) > hidden(second), `${card.id}: level 2 adds nothing`);
    assert.ok(first.some(part => typeof part === 'string' && /[a-z]/i.test(part)), `${card.id}: level 1 shows no word`);
  }
});
