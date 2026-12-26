import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');

test('hidden attributes override component display rules', async () => {
  const css = await read('../public/css/app.css');
  assert.match(css, /\[hidden\]\s*\{\s*display:\s*none\s*!important;\s*\}/);
});

test('talk controls have a primary and secondary action with a skip action below', async () => {
  const source = await read('../public/js/ui/talk-card.js');
  const panel = await read('../public/js/ui/speech-panel.js');
  assert.match(panel, /話さずに評価する/);
  assert.match(source, /speech-speak-row/);
  assert.match(source, /talk-bottom-row/);
});

test('talk speech notice is visible and typing advice does not suggest recording', async () => {
  const css = await read('../public/css/app.css');
  const panel = await read('../public/js/ui/speech-panel.js');
  const controller = await read('../public/js/ui/speech-controller.js');
  const session = await read('../public/js/ui/session.js');
  assert.match(css, /\.talk-bottom-row \.muted:empty\s*\{\s*display:\s*none;/);
  assert.doesNotMatch(css, /\.talk-bottom-row \.muted\s*\{\s*display:\s*none;/);
  assert.match(panel, /recommendTypingOnly/);
  assert.match(panel, /音声が聞こえませんでした。入力してみてください。/);
  assert.match(controller, /準備中…/);
  assert.match(panel, /audio\.play\(\)/);
  assert.match(panel, /playsinline/);
  assert.match(session, /recommendTypingOnly: card\.kind === 'talk'/);
});

test('phrase feedback keeps keyboard and confirmation controls available', async () => {
  const source = await read('../public/js/ui/phrase-card.js');
  assert.match(source, /入力した英文/);
  assert.match(source, /聞こえた英文/);
  assert.match(source, /typed-confirm/);
});

test('settings explains backup retention and provides pasted import', async () => {
  const source = await read('../public/js/ui/settings.js');
  assert.match(source, /コピーしたデータを貼り付けて読み込む/);
  assert.match(source, /7日/);
  assert.match(source, /APP_VERSION/);
  assert.match(await read('../public/js/version.js'), /'\d{4}-\d{2}-\d{2}\.\d+'/);
});

test('rating never hides the listen, record and speak buttons', async () => {
  const styles = await read('../public/css/app.css');
  const hidingRules = styles.split('}').filter(rule => /display:\s*none/.test(rule)).join('\n');
  assert.doesNotMatch(hidingRules, /speech-sample-row|speech-speak-row/);
});
