import test from 'node:test';
import assert from 'node:assert/strict';
import { RIGHT, WRONG, exitCode, judge } from '../scripts/feedback-cases.mjs';

const reply = corrected => ({ answered: true, mistakes: [], corrected, comment: '' });

test('the evaluation has its 18 wrong and 22 right answers', () => {
  assert.equal(WRONG.length, 18);
  assert.equal(RIGHT.length, 22);
  assert.equal(new Set([...WRONG, ...RIGHT].map(item => item.answer)).size, 40);
  for (const item of [...WRONG, ...RIGHT]) assert.ok(item.question && item.answer);
});

test('no wrong answer passes when the model leaves it as it is', () => {
  assert.deepEqual(WRONG.filter(item => judge(item, reply(item.answer)) !== 'missed').map(item => item.answer), []);
});

test('a wrong answer passes with its mistakes fixed, whatever the capitals and punctuation', () => {
  const movie = WRONG.find(item => item.question === 'How was the movie?');
  assert.equal(judge(movie, reply('It was so exciting that I was moved to tears!')), 'ok');
  const studying = WRONG.find(item => item.question === 'How do you learn English?');
  assert.equal(judge(studying, reply("I have been studying English, for three years")), 'ok');
});

test('a right answer passes only when its words stay', () => {
  const toast = RIGHT.find(item => item.answer === 'Toast and coffee.');
  assert.equal(judge(toast, reply('toast and coffee')), 'ok');
  assert.equal(judge(toast, reply('I have toast and coffee.')), 'changed');
  const quoted = RIGHT.find(item => item.answer.includes("She's great"));
  assert.equal(judge(quoted, reply(quoted.answer.replaceAll("'", '’'))), 'ok');
});

test('a missing reply is a failure, not a pass', () => {
  assert.equal(judge(WRONG[0], null), 'failed');
  assert.equal(judge(RIGHT[0], null), 'failed');
});

for (const [answer, halfFixed] of [
  ['I watch a movie and eated pizza at home.', 'I watched a movie and eated pizza at home.'],
  ['He is very kindly and he explain clearly.', 'He is very kindly and he explains clearly.'],
  ['It was so exciting that I am moved to tears.', 'It was so exciting that I were moved to tears.'],
  ['There are so much informations to remember.', 'There is so much informations to remember.'],
  ['It make me more easy to concentrate.', 'It make me easier to concentrate.'],
  ['Because of the train was delayed.', 'Because of the train delayed.'],
  ['If I have more time, I would learned cooking.', 'If I have more time, I will learned cooking.'],
  ['If I have more time, I would learned cooking.', 'If I have more time, I would learn cooking.'],
  ['I want new computer because my computer broken.', 'I want a new computer because my computer broken.']
]) test(`half a correction is not enough: ${halfFixed}`, () => {
  assert.equal(judge(WRONG.find(item => item.answer === answer), reply(halfFixed)), 'missed');
});

for (const [answer, fixed] of [
  ['I watch a movie and eated pizza at home.', 'I watched a movie and ate pizza at home.'],
  ['He is very kindly and he explain clearly.', 'He is very kind and he explains clearly.'],
  ['There are so much informations to remember.', "There's so much information to remember."],
  ['It make me more easy to concentrate.', 'It makes it easier for me to concentrate.'],
  ['Because of the train was delayed.', 'Because the train was delayed.'],
  ['Because of the train was delayed.', 'Because of the train delay.'],
  ['If I have more time, I would learned cooking.', "If I had more time, I'd learn cooking."],
  ['If I have more time, I would learned cooking.', 'If I have more time, I will learn cooking.'],
  ['I want new computer because my computer broken.', 'I want a new computer because my computer is broken.'],
  ['I want new computer because my computer broken.', 'I want a new computer because my computer broke.']
]) test(`a full correction passes: ${fixed}`, () => {
  assert.equal(judge(WRONG.find(item => item.answer === answer), reply(fixed)), 'ok');
});

test('an answer that the model calls off topic does not pass, because the app then shows no correction', () => {
  const brothers = WRONG.find(item => item.question === 'Who do you live with?');
  assert.equal(judge(brothers, { ...reply('I live with my parents and two brothers.'), answered: false }), 'unanswered');
  assert.equal(judge(RIGHT[0], { ...reply(RIGHT[0].answer), answered: false }), 'unanswered');
});

test('the evaluation succeeds only when every answer passes', () => {
  assert.equal(exitCode(['ok', 'ok']), 0);
  for (const verdict of ['missed', 'changed', 'failed', 'unanswered']) assert.equal(exitCode(['ok', verdict]), 1);
  assert.equal(exitCode([]), 1);
});
