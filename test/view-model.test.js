import test from 'node:test';
import assert from 'node:assert/strict';
import { countsAsSpoken, highlightPatternWords, markMissed, nextIntervalCaption, parseGoal, shouldRemindBackup, splitFrame, updateSettings } from '../public/js/core/view-model.js';

test('rating captions follow the review box intervals', () => {
  assert.equal(nextIntervalCaption('again', 3), '今日');
  assert.equal(nextIntervalCaption('good', 0), '明日');
  assert.equal(nextIntervalCaption('good', 1), '3日後');
  assert.equal(nextIntervalCaption('easy', 1), '7日後');
});

test('early ratings show the remaining days until the current due day', () => {
  assert.equal(nextIntervalCaption('good', { box: 2, dueDay: '2026-12-30' }, '2026-12-26'), '4日後');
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
  assert.deepEqual(highlightPatternWords("That's why it is useful for work and for life.", 'that is why *').filter(part => part.highlighted).map(part => part.word), ["That's", 'why']);
});

test('only successful recognition or a recording counts as spoken', () => {
  assert.equal(countsAsSpoken(), false);
  assert.equal(countsAsSpoken({ recognized: true }), true);
  assert.equal(countsAsSpoken({ recorded: true }), true);
});

test('missed marking preserves punctuation and expands contractions', () => {
  assert.deepEqual(markMissed("I'm ready, and I am here!", 'I am ready and I here'), [
    { text: "I'm", missed: false }, { text: 'ready,', missed: false },
    { text: 'and', missed: false }, { text: 'I', missed: false }, { text: 'am', missed: true },
    { text: 'here!', missed: false }
  ]);
});

test('settings patches preserve prior changes and imported progress', () => {
  const imported = { version: 1, cards: { saved: { box: 4 } }, settings: { rate: 0.8, dailyGoal: 8 } };
  const rate = updateSettings(imported, { rate: 1.2 });
  const goal = updateSettings(rate, { dailyGoal: 15 });
  assert.equal(goal.settings.rate, 1.2);
  assert.equal(goal.settings.dailyGoal, 15);
  assert.deepEqual(goal.cards, imported.cards);
});
