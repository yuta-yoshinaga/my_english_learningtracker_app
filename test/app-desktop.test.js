import test from 'node:test';
import assert from 'node:assert/strict';
import { launchApp } from './support/dom.js';
import { createState, exportState } from '../public/js/core/progress.js';

const desk = await launchApp();
const { tap, text } = desk;
const input = type => desk.all('input').find(item => item.type === type);
const noticeText = () => desk.notice.hidden ? '' : desk.notice.querySelector('span').textContent;
const backup = goal => exportState({ ...createState(), settings: { rate: 0.8, dailyGoal: goal } });

test('a desktop uses the browser recognizer and never calls the server', async () => {
  await tap('今日のレッスンを始める');
  await tap('話す');
  assert.match(text(), /聞こえた英文: I think chat works/);
  assert.equal(desk.nativeStarts(), 1);
  await tap('できた');
  assert.deepEqual(Object.values(desk.state().days)[0], { reviews: 1, speaking: 1 });
  assert.deepEqual(desk.requests, []);
  await tap('やめる');
  assert.match(text(), /今日 1 \/ 10/);
});

test('settings are saved and used for the sample voice', async () => {
  await tap('設定');
  input('range').value = '1.2';
  input('range').emit('change');
  input('number').value = '25';
  input('number').emit('change');
  assert.deepEqual(desk.state().settings, { rate: 1.2, dailyGoal: 25 });
  await desk.visit('/unit/unknown');
  await tap('聞く');
  assert.equal(desk.spoken.at(-1)[1], 1.2);
});

test('copying data and diagnostics falls back to a selectable field', async () => {
  await desk.visit('/settings');
  await tap('データをコピー');
  assert.deepEqual(JSON.parse(desk.clipboard.text), desk.state());
  await tap('音声の診断情報をコピー');
  assert.ok(JSON.parse(desk.clipboard.text).events.length > 0);
  assert.doesNotMatch(desk.clipboard.text, /I think chat/);
  desk.clipboard.blocked = true;
  const field = desk.byLabel('textarea', 'コピーするデータ');
  assert.equal(field.hidden, true);
  await tap('データをコピー');
  assert.equal(field.hidden, false);
  assert.deepEqual(JSON.parse(field.value), desk.state());
  await tap('音声の診断情報をコピー');
  assert.ok(JSON.parse(field.value).version);
  desk.notice.querySelector('button').click();
  assert.equal(desk.notice.hidden, true);
});

test('export downloads a file, or shares it where the browser can', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  await tap('データを書き出す');
  assert.deepEqual(desk.downloads, ['english-practice-backup.json']);
  const shared = [];
  desk.navigator.canShare = () => true;
  desk.navigator.share = async ({ files }) => { shared.push(await files[0].text()); };
  await tap('データを書き出す');
  assert.deepEqual(JSON.parse(shared[0]), desk.state());
  assert.match(noticeText(), /書き出しました/);
  desk.navigator.share = async () => { throw Object.assign(new Error('x'), { name: 'NotAllowedError' }); };
  await tap('データを書き出す');
  assert.match(noticeText(), /書き出せませんでした/);
});

test('import replaces progress only after confirmation and with valid data', async () => {
  const paste = () => desk.byLabel('textarea', '貼り付けたバックアップデータ');
  desk.answerConfirm(false);
  paste().value = backup(33);
  await tap('貼り付けたデータを読み込む');
  assert.equal(desk.state().settings.dailyGoal, 25);
  desk.answerConfirm(true);
  paste().value = '{broken';
  await tap('貼り付けたデータを読み込む');
  assert.match(noticeText(), /読み込めませんでした/);
  assert.equal(desk.state().settings.dailyGoal, 25);
  paste().value = backup(33);
  await tap('貼り付けたデータを読み込む');
  assert.equal(desk.state().settings.dailyGoal, 33);
  assert.equal(input('number').value, '33');
  const pick = async file => { input('file').files = [file]; input('file').emit('change'); await desk.settle(); };
  await pick({ text: async () => backup(44) });
  assert.equal(desk.state().settings.dailyGoal, 44);
  await pick({ text: async () => { throw new Error('unreadable'); } });
  assert.match(noticeText(), /読み込めませんでした/);
  assert.equal(desk.state().settings.dailyGoal, 44);
});

test('reset needs a confirmation', async () => {
  desk.answerConfirm(false);
  await tap('進捗をリセット');
  assert.equal(desk.state().settings.dailyGoal, 44);
  desk.answerConfirm(true);
  await tap('進捗をリセット');
  assert.deepEqual(desk.state(), createState());
});

test('home follows changes from another tab and unknown sessions lead home', async () => {
  await tap('ホームへ');
  desk.storage.set('english-tracker-state-v1', backup(55));
  desk.fire('storage');
  assert.match(text(), /今日 0 \/ 55/);
  await desk.visit('/result');
  assert.equal(desk.hash(), '#/');
});
