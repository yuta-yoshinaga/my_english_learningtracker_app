import test from 'node:test';
import assert from 'node:assert/strict';
import { launchApp } from './support/dom.js';
import { UNITS } from '../public/js/content/index.js';
import { createState } from '../public/js/core/progress.js';

const app = await launchApp();
let appTestQueue = Promise.resolve();
const serialTest = (name, run) => test(name, async () => {
  const current = appTestQueue.then(run);
  appTestQueue = current.catch(() => {});
  return current;
});
const unit = UNITS[0];
const phrases = unit.cards.filter(card => card.kind === 'phrase');
const talks = unit.cards.filter(card => card.kind === 'talk');
const primary = () => app.all('.bottom-zone .primary')[0].textContent;
const answer = async (rating = 'できた') => {
  await app.tap('話さずに評価する');
  await app.tap(rating);
};
const reset = async () => {
  app.storage.set('english-tracker-state-v1', JSON.stringify(createState()));
  app.fire('storage');
  await app.settle();
};

serialTest('part sessions start at the selected card, show progress and keep part results scoped', async () => {
  await app.visit('/');
  await reset();
  await app.visit(`/unit/${unit.id}`);
  assert.match(app.text(), /パート1 フレーズ/);
  assert.match(app.text(), /0\/4/);
  assert.equal(app.all('.unit-part').length, 3);
  assert.deepEqual(app.all('.unit-part').map(section => section.children.find(child => child.tagName === 'p').textContent), ['0/4', '0/4', '0/3']);
  assert.equal(app.text().includes(talks[0].questionEn), false);
  assert.equal(primary(), 'パート1を始める');
  await app.tap('パート1を始める');
  for (let i = 0; i < 4; i += 1) await answer(i === 0 ? 'まだ' : 'できた');
  await answer();
  assert.equal(app.hash(), '#/result');
  assert.match(app.text(), /パート1 \/ 3 が終わりました。/);
  assert.match(app.text(), /4 枚のカードを練習しました/);
  assert.ok(app.labels().includes('次のパートへ'));
  await app.tap('ホームへ');
  await app.visit(`/unit/${unit.id}`);
  assert.equal(primary(), 'パート2を始める');
  assert.match(app.text(), /4\/4/);
  await app.tap('パート2を始める');
  assert.ok(app.text().includes(phrases[4].ja));
  assert.equal(app.text().includes(phrases[4].en), false);
  for (let i = 0; i < 4; i += 1) await answer();
  assert.match(app.text(), /パート2 \/ 3 が終わりました。/);
  await app.tap('ホームへ');
  await app.visit(`/unit/${unit.id}`);
  assert.equal(primary(), 'パート3を始める');
  assert.deepEqual(app.all('.unit-part').map(section => section.children.find(child => child.tagName === 'p').textContent), ['4/4', '4/4', '0/3']);
  await app.tap('パート3を始める');
  for (let i = 0; i < 3; i += 1) await answer();
  assert.match(app.text(), /パート3 \/ 3 が終わりました。/);
  assert.ok(!app.labels().includes('次のパートへ'));
  assert.ok(!app.labels().includes('もう一回'));
  assert.ok(app.labels().includes('ホームへ'));
  await app.tap('ホームへ');
  await app.tap('今日のレッスンを始める');
  while (app.hash() === '#/session') await answer();
  assert.equal(app.hash(), '#/result');
  assert.doesNotMatch(app.text(), /パート\d+ \/ \d+ が終わりました/);
});

serialTest('each part button starts that part directly', async () => {
  await app.visit('/');
  await reset();
  await app.visit(`/unit/${unit.id}`);
  app.all('.unit-part')[2].lastElementChild.click();
  await app.settle();
  assert.equal(app.hash(), '#/session');
  assert.ok(app.text().includes(talks[0].questionEn));
});

serialTest('refreshing a unit after another tab advances progress updates its parts', async () => {
  await app.visit('/');
  await reset();
  await app.visit(`/unit/${unit.id}`);
  const state = createState();
  for (const card of phrases.slice(0, 4)) state.cards[card.id] = {
    box: 1, dueDay: '2099-01-01', reps: 1, lapses: 0
  };
  app.storage.set('english-tracker-state-v1', JSON.stringify(state));
  app.fire('storage');
  await app.settle();
  assert.deepEqual(app.all('.unit-part').map(section => section.children.find(child => child.tagName === 'p').textContent), ['4/4', '0/4', '0/3']);
  assert.equal(primary(), 'パート2を始める');
});

serialTest('a finished part keeps its scoped result when storage refreshes', async () => {
  await app.visit('/');
  await reset();
  await app.visit(`/unit/${unit.id}`);
  await app.tap('パート1を始める');
  for (let i = 0; i < 4; i += 1) await answer();
  assert.match(app.text(), /パート1 \/ 3 が終わりました。/);
  const changed = createState();
  changed.days['2026-12-26'] = { reviews: 1, speaking: 0 };
  app.storage.set('english-tracker-state-v1', JSON.stringify(changed));
  app.fire('storage');
  await app.settle();
  assert.match(app.text(), /パート1 \/ 3 が終わりました。/);
  assert.ok(app.labels().includes('次のパートへ'));
});

serialTest('a repeated card does not increase the unique part result count', async () => {
  await app.visit('/');
  await reset();
  await app.visit(`/unit/${unit.id}`);
  await app.tap('パート1を始める');
  await answer('まだ');
  for (let i = 1; i < 4; i += 1) await answer();
  await answer();
  assert.match(app.text(), /4 枚のカードを練習しました/);
  await app.tap('次のパートへ');
  assert.equal(app.hash(), '#/session');
  assert.ok(app.text().includes(phrases[4].ja));
  assert.match(app.text(), /1 \/ 4/);
});

serialTest('daily lessons practice five new cards, then continue with the next five', async () => {
  await app.visit('/');
  await reset();
  await app.tap('今日のレッスンを始める');
  const cardIds = [];
  for (let session = 0; session < 2; session += 1) {
    const ids = [];
    for (let i = 0; i < 5; i += 1) {
      const card = [...UNITS.flatMap(item => item.cards)].find(item => app.text().includes(item.kind === 'phrase' ? item.ja : item.questionEn));
      assert.ok(card, 'the current card is shown');
      ids.push(card.id);
      await answer();
    }
    assert.equal(app.hash(), '#/result');
    assert.match(app.text(), /5 枚のカードを練習しました/);
    if (session === 0) cardIds.push(...ids);
    else assert.equal(new Set([...cardIds, ...ids]).size, 10);
    if (session === 0) await app.tap('もう一回');
  }
  await app.tap('ホームへ');
  assert.match(app.text(), /今日 10 \/ 10/);
});

