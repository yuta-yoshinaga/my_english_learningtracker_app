import test from 'node:test';
import assert from 'node:assert/strict';
import { launchApp } from './support/dom.js';
import { UNITS } from '../public/js/content/index.js';

const app = await launchApp({ ios: true, transcribe: () => '' });
const goHome = async label => {
  assert.ok(app.labels().includes(label), `no ${label} on ${app.hash()}`);
  await app.tap(label);
  assert.equal(app.hash(), '#/');
  assert.ok(app.labels().includes('今日のレッスンを始める'));
};

test('every unit screen leads home from its fixed header', async () => {
  for (const unit of UNITS) {
    await app.visit(`/unit/${unit.id}`);
    assert.ok(app.all('.screen-header button').some(item => item.textContent === 'ホームへ'), unit.id);
    await goHome('ホームへ');
  }
});

test('settings, a lesson and its result lead home too', async () => {
  await app.visit('/settings');
  await goHome('ホームへ');
  await app.visit(`/unit/${UNITS[0].id}`);
  await app.tap('パート1を始める');
  await goHome('やめる');
  await app.visit(`/unit/${UNITS[0].id}`);
  await app.tap('パート1を始める');
  while (app.hash() === '#/session') { await app.tap('話さずに評価する'); await app.tap('できた'); }
  assert.equal(app.hash(), '#/result');
  await goHome('ホームへ');
});

test('a unit lists its phrases in Japanese, without giving the English away', async () => {
  for (const unit of UNITS) {
    await app.visit(`/unit/${unit.id}`);
    const phrases = unit.cards.filter(card => card.kind === 'phrase');
    const rows = app.all('.phrase-row');
    assert.deepEqual(rows.map(row => row.children[0].textContent), phrases.map(card => card.ja));
    assert.ok(rows.every(row => row.children[1].textContent === '聞く'));
    for (const card of phrases) assert.equal(app.text().includes(card.en), false, card.id);
    app.spoken.length = 0;
    rows[1].children[1].click();
    await app.settle();
    assert.deepEqual(app.spoken.map(([text]) => text), [phrases[1].en]);
  }
});
