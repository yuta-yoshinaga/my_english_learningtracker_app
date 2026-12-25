import test from 'node:test';
import assert from 'node:assert/strict';
import { tokenize, diffWords, similarity } from '../public/js/core/text.js';

test('tokenize normalizes case, curly quotes, punctuation, and explicit contractions', () => {
  assert.deepEqual(tokenize("IT’S what’s there’s he's she's I'm I'll I'd I've you're we're they're we'll don't doesn't didn't isn't aren't wasn't weren't can't cannot won't couldn't shouldn't wouldn't let's"),
    'it is what is there is he is she is i am i will i would i have you are we are they are we will do not does not did not is not are not was not were not can not can not will not could not should not would not let us'.split(' '));
  assert.deepEqual(tokenize('My boss’s, “great” plan!'), ['my', "boss's", 'great', 'plan']);
  assert.deepEqual(tokenize(null), []);
  assert.deepEqual(tokenize(undefined), []);
  assert.deepEqual(tokenize('  '), []);
});

test('tokenize expands I will and safely handles prototype property words', () => {
  assert.deepEqual(tokenize("I'll go"), ['i', 'will', 'go']);
  assert.deepEqual(tokenize('constructor'), ['constructor']);
  assert.equal(similarity('ok', 'okay'), 1);
});

test('tokenize strips accents and expands only explicit new contractions', () => {
  assert.deepEqual(tokenize("café something's everything's nothing's who's where's how's here's you'll they'll he'll she'll it'll you've we've they've haven't hasn't"),
    ['cafe', 'something', 'is', 'everything', 'is', 'nothing', 'is', 'who', 'is', 'where', 'is', 'how', 'is', 'here', 'is',
      'you', 'will', 'they', 'will', 'he', 'will', 'she', 'will', 'it', 'will', 'you', 'have', 'we', 'have', 'they', 'have',
      'have', 'not', 'has', 'not']);
  assert.deepEqual(tokenize("Mira's"), ["mira's"]);
});

test('diffWords reports ordered LCS differences', () => {
  assert.deepEqual(diffWords('I like tea', 'I really like coffee'), [
    { type: 'same', word: 'i' }, { type: 'extra', word: 'really' }, { type: 'same', word: 'like' },
    { type: 'missing', word: 'tea' }, { type: 'extra', word: 'coffee' }
  ]);
});

test('similarity uses token LCS and defines empty comparisons as zero', () => {
  assert.equal(similarity('one two', 'one three'), 0.5);
  assert.equal(similarity('', ''), 0);
  assert.equal(similarity('a', ''), 0);
});
