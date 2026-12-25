import test from 'node:test';
import assert from 'node:assert/strict';
import { countsAsSpoken, highlightPatternWords, nextIntervalCaption, parseGoal, shouldRemindBackup, splitFrame } from '../public/js/core/view-model.js';

test('rating captions follow the review box intervals', () => {
  assert.equal(nextIntervalCaption('again', 3), '今日');
  assert.equal(nextIntervalCaption('good', 0), '明日');
  assert.equal(nextIntervalCaption('good', 1), '3日後');
  assert.equal(nextIntervalCaption('easy', 1), '7日後');
});

test('backup reminder requires twenty reviews and seven days since export', () => {
  assert.equal(shouldRemindBackup(19, null, 100), false);
  assert.equal(shouldRemindBackup(20, null, 100), true);
  assert.equal(shouldRemindBackup(20, 100, 100 + 7 * 86400000), true);
  assert.equal(shouldRemindBackup(20, 100, 101), false);
});

test('goal input is finite, integer, and clamped to one through one hundred', () => {
  assert.equal(parseGoal('12.4'), 12);
  assert.equal(parseGoal('0'), 1);
  assert.equal(parseGoal('1000'), 100);
  assert.equal(parseGoal('nope'), 10);
});

test('frames split into literal parts with gaps and never expose placeholder underscores', () => {
  assert.deepEqual(splitFrame('I prefer ___ for ___.').map(part => part.gapAfter), [true, true, false]);
  assert.deepEqual(splitFrame('I prefer ___ for ___.').map(part => part.text), ['I prefer ', ' for ', '.']);
});

test('pattern matching words are identified without marking wildcard words', () => {
  assert.deepEqual(highlightPatternWords('I think chat works better for quick questions.', 'i think * works better for *').filter(part => part.highlighted).map(part => part.word), ['I', 'think', 'works', 'better', 'for']);
});

test('only successful recognition or a recording counts as spoken', () => {
  assert.equal(countsAsSpoken(), false);
  assert.equal(countsAsSpoken({ recognized: true }), true);
  assert.equal(countsAsSpoken({ recorded: true }), true);
});
