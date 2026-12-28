import test from 'node:test';
import assert from 'node:assert/strict';
import { launchApp } from './support/dom.js';
import { UNITS } from '../public/js/content/index.js';
import { createState } from '../public/js/core/progress.js';

const app = await launchApp({ ios: true, transcribe: () => currentTranscript });
let currentTranscript = '';
const unit = UNITS[0];
const phrases = unit.cards.filter(card => card.kind === 'phrase');
const reset = async (reviewed = false) => {
  const state = createState();
  if (reviewed) for (const card of phrases.slice(0, 2)) {
    state.cards[card.id] = { box: 1, dueDay: '2099-01-01', reps: 1, lapses: 0 };
  }
  app.storage.set('english-tracker-state-v1', JSON.stringify(state));
  app.fire('storage');
  await app.settle();
};
// The first phrase is 'I think chat works better for quick questions.'; its pattern leaves three words out.
const HIDDEN = ['chat', 'quick', 'questions'];
const shownHint = () => app.all('.phrase-answer .frame').map(item => item.textContent);
const hideCheck = expected => {
  assert.deepEqual(shownHint(), [expected]);
  const slots = app.all('.phrase-answer .slot');
  assert.equal(slots.length, HIDDEN.length);
  assert.ok(slots.every(slot => slot.attributes['aria-label'] === '空欄'));
  const attributes = JSON.stringify(app.all('.phrase-answer span').map(item => [item.attributes, item.className]));
  for (const word of HIDDEN) {
    assert.equal(app.text().includes(word), false, `${word} is on the screen`);
    assert.equal(attributes.includes(word), false, `${word} is in an attribute`);
  }
};
const LEVEL_ONE = 'I think  works better for  .';
const LEVEL_TWO = 'I think c works better for q q.';

test('review hints open in two stages, preserve capture, then show the full result and reset next card', async () => {
  await app.visit(`/unit/${unit.id}`);
  await reset(true);
  await app.tap('全部通して練習');
  const sentence = phrases[0].en;
  assert.deepEqual(shownHint(), []);
  await app.tap('ヒントを見る');
  assert.ok(app.labels().includes('もう少し見る'));
  assert.ok(app.labels().includes('英文を見る'));
  hideCheck(LEVEL_ONE);
  await app.tap('もう少し見る');
  assert.equal(app.labels().includes('もう少し見る'), false);
  assert.ok(app.labels().includes('英文を見る'));
  hideCheck(LEVEL_TWO);
  await app.tap('英文を見る');
  assert.equal(app.all('.phrase-answer .frame')[0].textContent, sentence);
  assert.equal(app.labels().includes('ヒントを見る'), false);
  assert.equal(app.labels().includes('英文を見る'), false);
  await app.tap('やめる');
});

test('hints never expose hidden words, do not affect ratings, and survive a redo while listening', async () => {
  await app.visit(`/unit/${unit.id}`);
  await reset(true);
  await app.tap('全部通して練習');
  const sentence = phrases[0].en;
  await app.tap('ヒントを見る');
  assert.deepEqual(app.state().days, {});
  await app.tap('話す');
  if (app.all('input').some(item => item.attributes['aria-label'] === '合言葉')) {
    app.byLabel('input', '合言葉').value = 'good';
    await app.tap('保存');
    await app.tap('話す');
  }
  assert.equal(app.tracks.filter(track => track.live).length, 1);
  await app.tap('やり直す');
  hideCheck(LEVEL_ONE);
  await app.tap('もう少し見る');
  hideCheck(LEVEL_TWO);
  await new Promise(resolve => setTimeout(resolve, 400));
  await app.settle();
  assert.equal(app.tracks.filter(track => track.live).length, 1);
  assert.deepEqual(app.state().days, {});
  currentTranscript = sentence;
  await app.tap('止める');
  assert.match(app.text(), new RegExp(sentence));
  assert.equal(app.all('.rating-row').length, 1);
  await app.tap('できた');
  assert.ok(app.text().includes(phrases[1].ja));
  assert.equal(app.labels().includes('ヒントを見る'), true);
  assert.equal(app.all('.phrase-answer .frame').length, 0);
  await app.tap('やめる');
});

test('a phrase never practised hides its English and offers the same hints', async () => {
  await app.visit(`/unit/${unit.id}`);
  await reset();
  await app.tap('全部通して練習');
  assert.deepEqual(shownHint(), []);
  assert.equal(app.text().includes(phrases[0].en), false);
  assert.ok(app.text().includes(phrases[0].ja));
  assert.ok(app.labels().includes('ヒントを見る'));
  assert.ok(app.labels().includes('英文を見る'));
  await app.tap('ヒントを見る');
  hideCheck(LEVEL_ONE);
  await app.tap('もう少し見る');
  hideCheck(LEVEL_TWO);
  await app.tap('英文を見る');
  assert.deepEqual(shownHint(), [phrases[0].en]);
  assert.deepEqual(app.state().cards, {});
  await app.tap('やめる');
});

test('question cards do not have hint controls', async () => {
  await app.visit(`/unit/${unit.id}`);
  await reset();
  await app.tap('全部通して練習');
  await app.tap('話さずに評価する');
  await app.tap('できた');
  for (let i = 1; i < phrases.length; i += 1) {
    await app.tap('話さずに評価する');
    await app.tap('できた');
  }
  while (app.hash() === '#/session' && app.all('.question-hero').length === 0) {
    await app.tap('話さずに評価する');
    await app.tap('できた');
  }
  assert.equal(app.all('.question-hero').length, 1);
  assert.equal(app.labels().includes('ヒントを見る'), false);
  assert.equal(app.labels().includes('英文を見る'), false);
  await app.tap('やめる');
});

test('the whole sentence can be opened from any stage', async () => {
  for (const steps of [[], ['ヒントを見る'], ['ヒントを見る', 'もう少し見る']]) {
    await app.visit(`/unit/${unit.id}`);
    await reset(true);
    await app.tap('全部通して練習');
    for (const step of steps) await app.tap(step);
    await app.tap('英文を見る');
    assert.deepEqual(shownHint(), [phrases[0].en]);
    assert.equal(app.labels().some(label => ['ヒントを見る', 'もう少し見る', '英文を見る'].includes(label)), false);
    await app.tap('やめる');
  }
});
