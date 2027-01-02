import test from 'node:test';
import assert from 'node:assert/strict';
import { launchApp } from './support/dom.js';
import { markExtra } from '../public/js/core/view-model.js';

const extras = (sentence, attempt) => markExtra(sentence, attempt).filter(part => part.extra).map(part => part.text);

for (const [name, sentence, attempt, expected] of [
  ['an added word', 'I think chat works.', 'I really think chat works', ['really']],
  ['added words at both ends', 'I think chat works.', 'well I think chat works today', ['well', 'today']],
  ['a wrong word in place of the right one', 'Open the door.', 'Open a door', ['a']],
  ['only the second of a repeated word', 'I think so.', 'I I think so', ['I']],
  ['an added word after a contraction', 'I am ready.', "I'm so ready", ['so']],
  ['an added word before a contraction', "I don't know.", 'I really do not know', ['really']],
  ['a contraction that adds a word', 'I know.', "I don't know", ["don't"]],
  ['a word with an accent', 'I like it.', 'I like café it', ['café']],
  ['a word after a lone symbol', 'I like it.', 'I – like – it now', ['now']],
  ['every word of an unrelated answer', 'Open it.', 'hello there', ['hello', 'there']],
  ['nothing when only case, punctuation and contractions differ', "I'm ready, and it is fine.", "i am ready and it's FINE!", []],
  ['nothing when a word is only missing', 'I think chat works.', 'I think works', []],
  ['nothing for an empty answer', 'I think so.', '  ', []]
]) test(`extra words: ${name}`, () => assert.deepEqual(extras(sentence, attempt), expected));

test('the marked answer keeps every part as it was written, in order', () => {
  assert.deepEqual(markExtra('I like it.', 'I  really, like – it! 日本'), [
    { text: 'I', extra: false }, { text: 'really,', extra: true }, { text: 'like', extra: false },
    { text: '–', extra: false }, { text: 'it!', extra: false }, { text: '日本', extra: false }
  ]);
  assert.equal(markExtra('I like it.', 'I I like it').findIndex(part => part.extra), 1);
});

test('a phrase card marks the extra words in the answer and lists them', async () => {
  const app = await launchApp();
  const answer = async value => {
    await app.tap('キーボードで入力');
    app.all('textarea').find(item => item.attributes['aria-label'] === '英文を入力').value = value;
    await app.tap('確認する');
  };
  const marked = () => app.all('.extra-word').map(item => item.textContent.trim());
  await app.tap('今日のレッスンを始める');
  await answer('I really think that chat works better for quick questions');
  assert.match(app.text(), /抜けた語: なし余分な語: really、that入力した英文: I really think that chat works better for quick questions/);
  assert.deepEqual(marked(), ['really', 'that']);
  await answer('I think chat works better for quick questions');
  assert.match(app.text(), /抜けた語: なし余分な語: なし入力した英文: I think chat/);
  assert.deepEqual(marked(), []);
});
