import test from 'node:test';
import assert from 'node:assert/strict';
import { feedbackView } from '../public/js/core/feedback-view.js';

const mistake = (from, to) => ({ from, to, why: '理由です。' });
const reply = (corrected, mistakes = [], more = {}) => ({ answered: true, corrected, mistakes, comment: ' よく伝わります。 ', ...more });
const view = (corrected, mistakes = [], more = {}) => ({ answered: true, corrected, mistakes, comment: 'よく伝わります。', ...more });
const NONE = view(null);

const CASES = [
  ['a real mistake is shown', 'I go home.', reply('I went home.', [mistake('go', 'went')]), view('I went home.', [mistake('go', 'went')])],
  ['an unchanged answer has nothing to correct', 'I went home.', reply('I went home.'), NONE],
  ['punctuation, quotes, case and spaces are not mistakes in speech', "i say it's  kind of like this",
    reply('I say, “It’s kind of like this.”', [mistake("i say it's", 'I say, “It’s')]), NONE],
  ['a hyphen is not a mistake in speech', 'It is a well known shop.', reply('It is a well-known shop.', [mistake('well known', 'well-known')]), NONE],
  ['a missing apostrophe that changes the word is shown', 'Its cold.', reply("It's cold.", [mistake('Its', "It's")]), view("It's cold.", [mistake('Its', "It's")])],
  ['an entry that changes only punctuation is left out', 'Well I go home', reply('Well, I went home.', [mistake('Well', 'Well,'), mistake('go', 'went')]),
    view('Well, I went home.', [mistake('go', 'went')])],
  ['every change of the corrected sentence is explained', 'a b c', reply('x y z', [mistake('a', 'x'), mistake('b', 'y'), mistake('c', 'z')]),
    view('x y z', [mistake('a', 'x'), mistake('b', 'y'), mistake('c', 'z')])],
  ['mistakes without a changed sentence contradict it and are dropped', 'I went home.', reply('I went home.', [mistake('went', 'go')]), NONE],
  ['a changed sentence without reasons is still shown', 'I go home.', reply(' I went home. '), view('I went home.')],
  ['an empty correction is no correction', 'I go home.', reply('  ', [mistake('go', 'went')]), NONE],
  ['an answer to another question is not corrected', 'I like ramen.', reply('I like short meetings.', [mistake('ramen', 'short meetings')], { answered: false }),
    view(null, [], { answered: false })]
];

for (const [name, answer, given, expected] of CASES) {
  test(`feedback: ${name}`, () => {
    const before = structuredClone(given);
    assert.deepEqual(feedbackView(answer, given), expected);
    assert.deepEqual(given, before);
  });
}
