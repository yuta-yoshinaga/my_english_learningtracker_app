import test from 'node:test';
import assert from 'node:assert/strict';
import { launchApp } from './support/dom.js';
import { UNITS } from '../public/js/content/index.js';
import { createState } from '../public/js/core/progress.js';

test('repeating daily extra practice rotates away from the previous five cards', async () => {
  const app = await launchApp();
  const state = createState();
  const cards = UNITS.flatMap(unit => unit.cards);
  for (const card of cards) state.cards[card.id] = {
    box: 1, dueDay: '2099-01-01', reps: 1, lapses: 0
  };
  app.storage.set('english-tracker-state-v1', JSON.stringify(state));
  app.fire('storage');
  await app.settle();
  const answer = async () => {
    await app.tap('話さずに評価する');
    await app.tap('できた');
  };
  const collectFive = async () => {
    const ids = [];
    for (let i = 0; i < 5; i += 1) {
      const card = cards.find(item => app.text().includes(item.kind === 'phrase' ? item.ja : item.questionEn));
      assert.ok(card, 'the current card is visible');
      ids.push(card.id);
      await answer();
    }
    return ids;
  };
  await app.tap('今日のレッスンを始める');
  const first = await collectFive();
  await app.tap('もう一回');
  const second = await collectFive();
  assert.equal(new Set([...first, ...second]).size, 10);
});
