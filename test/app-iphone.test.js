import test from 'node:test';
import assert from 'node:assert/strict';
import { launchApp } from './support/dom.js';
import { UNITS } from '../public/js/content/index.js';

// The steps share one running app, as on a real phone, so their order matters.
let heard = '';
let transcribe = () => heard;
const phone = await launchApp({ ios: true, transcribe: () => transcribe() });
const { tap, text } = phone;
const today = () => Object.values(phone.state().days)[0];
const unit = UNITS[0];
const phrases = unit.cards.filter(card => card.kind === 'phrase');

test('speaking asks for the passcode once and keeps the microphone off until then', async () => {
  await phone.visit(`/unit/${unit.id}`);
  assert.match(text(), new RegExp(unit.titleJa));
  await tap('全部通して練習');
  await tap('話す');
  assert.match(text(), /合言葉が必要です/);
  assert.match(text(), /Cloudflareに送ります/);
  assert.equal(phone.tracks.length, 0);
  await tap('保存');
  assert.deepEqual(phone.requests, []);
  phone.byLabel('input', '合言葉').value = 'bad';
  await tap('保存');
  assert.match(text(), /合言葉が違います/);
  phone.byLabel('input', '合言葉').value = ' Good ';
  await tap('保存');
  assert.match(text(), /合言葉を保存しました/);
});

test('redoing a phrase take discards it, then stop sends one take and exposes one result', async () => {
  await phone.visit(`/unit/${unit.id}`);
  await tap('全部通して練習');
  assert.equal(phone.labels().includes('やり直す'), false);
  const transcribes = () => phone.requests.filter(path => path === '/api/transcribe').length;
  await tap('話す');
  assert.ok(phone.labels().includes('やり直す'));
  await tap('やり直す');
  assert.equal(transcribes(), 0);
  assert.equal(phone.all('.rating-row').length, 0);
  assert.equal(phone.text().includes('聞こえた英文:'), false);
  assert.ok(phone.tracks.filter(track => track.live).length <= 1);
  await new Promise(resolve => setTimeout(resolve, 80));
  await phone.settle();
  assert.match(text(), /どうぞ、話してください/);
  heard = phrases[0].en;
  await tap('止める');
  assert.equal(transcribes(), 1);
  assert.equal(phone.labels().includes('やり直す'), false);
  assert.equal(phone.all('.rating-row').length, 1);
  assert.equal(phone.tracks.filter(track => track.live).length, 0);
  assert.equal(phone.state(), null);
});

test('a spoken phrase shows the missed words, can be replayed and is counted as speaking', async () => {
  heard = phrases[0].en.split(' ').slice(1).join(' ');
  await tap('話す');
  assert.match(text(), /どうぞ、話してください/);
  await tap('止める');
  assert.match(text(), new RegExp(`抜けた語: ${phrases[0].en.split(' ')[0]}余分な語: なし聞こえた英文`));
  assert.equal(phone.all('.rating-row').length, 1);
  await tap('自分の声');
  assert.ok(phone.labels().includes('再生を止める'));
  await tap('再生を止める');
  assert.ok(phone.labels().includes('自分の声を聞く'));
  await tap('できた');
  assert.deepEqual(today(), { reviews: 1, speaking: 1 });
  assert.match(text(), new RegExp(`2 / ${unit.cards.length}`));
  assert.equal(phone.nativeStarts(), 0);
  assert.ok(phone.tracks.every(track => !track.live));
});

test('typing works without the microphone and is not counted as speaking', async () => {
  await tap('キーボードで入力');
  phone.byLabel('textarea', '英文を入力').value = phrases[1].en;
  await tap('確認する');
  assert.match(text(), /抜けた語: なし/);
  assert.match(text(), /入力した英文/);
  await tap('余裕');
  assert.deepEqual(today(), { reviews: 2, speaking: 1 });
});

test('a plain recording stays on the device', async () => {
  const before = phone.requests.length;
  await tap('お手本を聞く');
  assert.equal(phone.spoken.at(-1)[0], phrases[2].en);
  await tap('録音する');
  assert.match(text(), /録音中です/);
  await tap('録音を止める');
  assert.match(text(), /録音しました/);
  assert.equal(phone.requests.length, before);
  await tap('できた');
});

test('an unheard take explains itself and the card can be skipped', async () => {
  heard = '';
  await tap('話す');
  await tap('止める');
  assert.match(text(), /音声が聞こえませんでした/);
  await tap('話さずに評価する');
  await tap('できた');
  assert.match(text(), new RegExp(`5 / ${unit.cards.length}`));
});

test('a question accepts speech, checks the pattern and leads to the result', async () => {
  while (!phone.all('.question-hero').length) { await tap('話さずに評価する'); await tap('できた'); }
  await tap('確認する');
  assert.match(text(), /まず一文/);
  await tap('質問を聞く');
  assert.equal(phone.labels().includes('やり直す'), false);
  await tap('日本語を見る');
  assert.equal(phone.all('.talk-screen p').some(item => /[ぁ-ん]/.test(item.textContent)), true);
  heard = 'Bananas yellow.';
  await tap('話す');
  assert.equal(phone.labels().includes('やり直す'), false);
  await tap('止める');
  const answer = phone.byLabel('textarea', '英語の回答');
  assert.equal(answer.value, heard);
  await tap('確認する');
  assert.match(text(), /今回の型は見つかりませんでした/);
  const talk = unit.cards.find(card => card.kind === 'talk');
  answer.value = talk.models[0];
  await tap('確認する');
  assert.match(text(), /型が使えています/);
  await tap('お手本を聞く');
  assert.equal(phone.spoken.at(-1)[0], talk.models[0]);
  assert.equal(phone.all('.rating-row').length, 1);
  await tap('まだ');
  while (phone.hash() === '#/session') { await tap('話さずに評価する'); await tap('できた'); }
  assert.equal(phone.hash(), '#/result');
  assert.match(text(), new RegExp(`${unit.cards.length} 枚のカードを練習しました`));
  assert.match(text(), /まだ 1/);
  await tap('ホームへ');
  assert.equal(phone.hash(), '#/');
});

test('learned phrases hide their English until asked', async () => {
  await tap(`1${unit.titleJa}`);
  await tap('全部通して練習');
  assert.ok(phone.labels().includes('英文を見る'));
  assert.equal(phone.all('.phrase-answer .frame').length, 0);
  await tap('話す');
  await tap('やり直す');
  assert.ok(phone.labels().includes('英文を見る'));
  assert.equal(phone.all('.phrase-answer .frame').length, 0);

  let resolveTranscript;
  transcribe = () => new Promise(resolve => { resolveTranscript = resolve; });
  await tap('止める');
  await new Promise(resolve => setTimeout(resolve, 10));
  await phone.settle();
  assert.ok(phone.labels().includes('やり直す'));
  await tap('やり直す');
  resolveTranscript(phrases[0].en);
  await phone.settle();
  assert.ok(phone.labels().includes('英文を見る'));
  assert.equal(phone.all('.phrase-answer .frame').length, 0);
  assert.equal(phone.all('.rating-row').length, 0);
  assert.equal(phone.text().includes('聞こえた英文:'), false);
  transcribe = () => heard;
  await tap('英文を見る');
  assert.equal(phone.all('.phrase-answer .frame')[0].textContent, phrases[0].en);
  await tap('やめる');
  assert.equal(phone.hash(), '#/');
});
