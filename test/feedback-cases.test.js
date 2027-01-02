import test from 'node:test';
import assert from 'node:assert/strict';
import { RIGHT, WRONG, judge } from '../scripts/feedback-cases.mjs';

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
