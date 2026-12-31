import test from 'node:test';
import assert from 'node:assert/strict';
import { launchApp } from './support/dom.js';
import { UNITS } from '../public/js/content/index.js';

const GO = { answered: true, mistakes: [{ from: 'go', to: 'went', why: '過去の話なので過去形にします。' }],
  corrected: 'I went to the park.', comment: '公園に行ったことが伝わりました。' };
const FINE = { answered: true, mistakes: [], corrected: 'I am fine.', comment: '気持ちが伝わりました。' };
const PENDING = 'AIが確認しています…';
const asked = [];
let heard = '';
let answerWith = async () => Response.json(GO);
const app = await launchApp({ ios: true, transcribe: () => heard, feedback: async (body, signal) => {
  asked.push({ ...body, signal });
  return answerWith(body, signal);
} });
const [first, second] = UNITS[0].cards.filter(card => card.kind === 'talk');
const field = () => app.byLabel('textarea', '英語の回答');
const box = () => app.all('.ai-feedback').map(item => item.textContent).join('');
const openQuestion = async () => {
  await app.visit('/');
  await app.visit(`/unit/${UNITS[0].id}`);
  await app.tap('全部通して練習');
  while (!app.all('.question-hero').length) { await app.tap('話さずに評価する'); await app.tap('できた'); }
  asked.length = 0;
};
const check = async answer => { field().value = answer; await app.tap('確認する'); };
/** A reply that waits until it is released. */
const held = value => {
  let release;
  answerWith = () => new Promise(resolve => { release = () => resolve(Response.json(value)); });
  return async () => { release(); await app.settle(); };
};

test('without a passcode the card asks for it, sends nothing and can still be rated', async () => {
  await openQuestion();
  assert.match(app.text(), /答えの文は、確認のためCloudflareのAIに送ります。保存しません。/);
  await check('I go to park.');
  assert.equal(asked.length, 0);
  assert.equal(app.all('.rating-row').length, 1);
  assert.match(app.text(), /お手本の答え/);
  app.byLabel('input', '合言葉').value = 'good';
  await app.tap('保存');
  assert.deepEqual(asked.map(({ question, answer }) => ({ question, answer })), [{ question: first.questionEn, answer: 'I go to park.' }]);
  assert.match(box(), /直した文/);
});

test('feedback shows the corrected sentence, the reason and how it sounds', async () => {
  await openQuestion();
  answerWith = async () => Response.json(GO);
  await check('I go to the park.');
  for (const part of [GO.corrected, '過去の話なので過去形にします。', GO.comment, 'AIの確認は間違うことがあります。']) assert.ok(box().includes(part), part);
  assert.equal(app.all('.feedback-mistake').length, 1);
  assert.match(app.all('.feedback-mistake')[0].textContent, /go → went/);
  assert.equal(box().includes(PENDING), false);
  await app.tap('直した文を聞く');
  assert.equal(app.spoken.at(-1)[0], GO.corrected);
  assert.match(app.text(), /お手本の答え/);
});

test('a correct answer is told so, and an answer to something else is not corrected', async () => {
  await openQuestion();
  answerWith = async () => Response.json(FINE);
  await check('I am fine.');
  assert.match(box(), /直すところはありません。/);
  assert.ok(box().includes(FINE.comment));
  assert.equal(app.labels().includes('直した文を聞く'), false);
  answerWith = async () => Response.json({ ...GO, answered: false, comment: '会議の長さについて話してみましょう。' });
  await check('I like ramen.');
  assert.ok(box().includes('会議の長さについて話してみましょう。'));
  assert.equal(box().includes('直すところはありません。') || box().includes(GO.corrected), false);
});

test('rating never waits for the feedback, and a late reply does not reach the next card', async () => {
  await openQuestion();
  const release = held(GO);
  await check('I go to the park.');
  assert.ok(box().includes(PENDING));
  assert.equal(app.all('.rating-row').length, 1);
  await app.tap('できた');
  assert.ok(app.text().includes(second.questionEn));
  assert.equal(asked[0].signal.aborted, true);
  await release();
  assert.equal(app.text().includes(GO.corrected), false);
  assert.equal(app.all('.rating-row').length, 0);
});

test('only the newest answer gets feedback, and the same answer is not sent twice', async () => {
  await openQuestion();
  const release = held(GO);
  await check('I go to the park.');
  await app.tap('確認する');
  assert.equal(asked.length, 1);
  answerWith = async () => Response.json(FINE);
  await check('I am fine.');
  assert.equal(asked.length, 2);
  assert.equal(asked[0].signal.aborted, true);
  await release();
  assert.ok(box().includes(FINE.comment));
  assert.equal(box().includes(GO.corrected), false);
  await app.tap('確認する');
  assert.equal(asked.length, 2);
  assert.ok(box().includes(FINE.comment));
  assert.equal(app.all('.rating-row').length, 1);
});

test('saying it again drops the feedback on the old answer', async () => {
  await openQuestion();
  const release = held(GO);
  await check('I go to the park.');
  heard = 'I went to the park.';
  await app.tap('話す');
  await app.tap('止める');
  assert.equal(field().value, heard);
  await release();
  assert.equal(app.text().includes(GO.corrected), false);
  assert.equal(app.text().includes(PENDING), false);
  assert.equal(box(), '');
  assert.equal(app.tracks.filter(track => track.live).length, 0);
  answerWith = async () => Response.json({ ...FINE, corrected: heard });
  await app.tap('確認する');
  assert.match(box(), /直すところはありません。/);
});

test('a failure says so, keeps the model answers and can be tried again', async () => {
  await openQuestion();
  const failed = code => new RegExp(`AIの確認ができませんでした。お手本と比べてみてください。（コード: ${code}）`);
  const offline = /通信できませんでした。電波を確かめて、もう一度「確認する」を押してください。（コード: network）/;
  const cases = [[async () => new Response('{}', { status: 502 }), failed('http-502')], [async () => { throw new TypeError('offline'); }, offline],
    [async () => new Response('<html>', { status: 200 }), failed('reply')], [async () => Response.json({ answered: true }), failed('reply')],
    [async () => new Response('{}', { status: 429 }), /短い間に使いすぎました/]];
  for (const [reply, message] of cases) {
    answerWith = reply;
    await check('I go to the park.');
    assert.match(box(), message);
    assert.match(app.text(), /お手本の答え/);
    assert.equal(app.all('.rating-row').length, 1);
  }
  // The lost connection was tried twice.
  assert.equal(asked.length, cases.length + 1);
  answerWith = async () => Response.json(GO);
  await app.tap('確認する');
  assert.ok(box().includes(GO.corrected));
});

test('a passcode that was changed is asked for again', async () => {
  await openQuestion();
  answerWith = async () => new Response('{}', { status: 401 });
  await check('I go to the park.');
  assert.match(box(), /合言葉が違います/);
  answerWith = async () => Response.json(GO);
  app.byLabel('input', '合言葉').value = 'good';
  await app.tap('保存');
  assert.ok(box().includes(GO.corrected));
});

test('an empty answer is not sent', async () => {
  await openQuestion();
  await check('   ');
  assert.equal(asked.length, 0);
  assert.match(app.text(), /まず一文/);
  assert.equal(app.all('.rating-row').length, 0);
});

test('the feedback stands above the model answers', async () => {
  await openQuestion();
  answerWith = async () => Response.json(GO);
  await check('I go to the park.');
  assert.ok(app.text().indexOf('直した文') < app.text().indexOf('お手本の答え'));
});

test('a passcode saved too late does not send an answer the user has left', async t => {
  const leave = [async () => app.tap('できた'), async () => check('I went home.')];
  for (const go of leave) {
    await openQuestion();
    answerWith = async () => new Response('{}', { status: 401 });
    await check('I go to the park.');
    asked.length = 0;
    let release;
    const real = globalThis.fetch;
    t.mock.method(globalThis, 'fetch', (path, options) => path === '/api/check'
      ? new Promise(resolve => { release = () => resolve(new Response(null, { status: 204 })); }) : real(path, options));
    app.byLabel('input', '合言葉').value = 'good';
    await app.tap('保存');
    assert.equal(typeof release, 'function');
    await go();
    release();
    await app.settle();
    t.mock.restoreAll();
    assert.equal(asked.length, 0);
  }
});

test('going back to an earlier answer never shows the feedback on another one', async () => {
  await openQuestion();
  answerWith = async () => Response.json(FINE);
  await check('I am fine.');
  const release = held(GO);
  await check('I go to the park.');
  answerWith = async () => Response.json(FINE);
  await check('I am fine.');
  await release();
  assert.ok(box().includes(FINE.comment));
  assert.equal(box().includes(GO.corrected), false);
});

test('typing on drops feedback that is still on its way, but keeps what is there to read', async () => {
  const type = async text => { field().value = text; field().dispatchEvent(new Event('input')); await app.settle(); };
  await openQuestion();
  const release = held(GO);
  await check('I go to the park.');
  await type('I go to the park now.');
  assert.equal(asked[0].signal.aborted, true);
  await release();
  assert.equal(box(), '');
  answerWith = async () => Response.json(GO);
  await app.tap('確認する');
  await type('I went to the park.');
  assert.ok(box().includes(GO.corrected));
});
