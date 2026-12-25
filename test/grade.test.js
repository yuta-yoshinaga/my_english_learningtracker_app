import test from 'node:test';
import assert from 'node:assert/strict';
import { matchesPattern, gradeSpoken, gradeComposition } from '../public/js/core/grade.js';

test('patterns match contiguous token runs anywhere and expand contractions', () => {
  assert.equal(matchesPattern('I think that is why we learn', 'that\'s why *'), true);
  assert.equal(matchesPattern('it helps a lot today', 'it helps *'), true);
  assert.equal(matchesPattern('this is better than before', '* is *er than *'), true);
  assert.equal(matchesPattern('a is better than b', '* is *er than *'), true);
  assert.equal(matchesPattern('because', 'because *'), false);
  assert.equal(matchesPattern('hello world', '*'), true);
  assert.equal(matchesPattern('hello', '*er'), false);
  assert.equal(matchesPattern('teacher interesting', '*er'), true);
  assert.equal(matchesPattern('a xx is better than b', '* is *er than *'), true);
  assert.equal(matchesPattern('x .+ y', '.+'), false);
});

test('spoken grade thresholds and empty retry', () => {
  assert.deepEqual(gradeSpoken('a b c d e', 'a b c d e'), { score: 100, diff: [{type:'same',word:'a'},{type:'same',word:'b'},{type:'same',word:'c'},{type:'same',word:'d'},{type:'same',word:'e'}], verdict: 'great' });
  assert.equal(gradeSpoken('a b c d e', 'a b c d').verdict, 'close');
  assert.equal(gradeSpoken('hello', '').verdict, 'retry');
  assert.equal(gradeSpoken('', '').score, 0);
});

test('composition verdict follows pattern usage, not model similarity', () => {
  assert.equal(gradeComposition('It helps me learn', { patterns: ['it helps *'], models: ['It improves my life'] }).verdict, 'great');
  assert.equal(gradeComposition('unrelated answer', { patterns: ['because *'], models: ['unrelated answer'] }).verdict, 'retry');
  const empty = gradeComposition('', { patterns: [], models: [] });
  assert.equal(empty.verdict, 'retry');
  assert.equal(empty.patternUsed, false);
});
