import test from 'node:test';
import assert from 'node:assert/strict';
import { createFeedbackClient } from '../public/js/speech/feedback-client.js';

const GOOD = { answered: true, mistakes: [], corrected: 'I am fine.', comment: '伝わります。' };
const setup = (request, code = 'good', timing = {}) => {
  const passcode = { get: () => code, clear() { this.cleared = true; } };
  return { passcode, ...createFeedbackClient({ passcode, fetch: request, ...timing }) };
};
test('missing passcode sends nothing', async () => {
  const client = setup(() => assert.fail('sent'), '');
  assert.deepEqual(await client.ask('question', 'answer').result, { ok: false, reason: 'passcode' });
});
test('success sends answer and question and returns feedback', async () => {
  let options;
  const client = setup(async (url, init) => { options = [url, init]; return Response.json(GOOD); });
  assert.deepEqual(await client.ask('Q?', 'A.').result, { ok: true, feedback: GOOD });
  assert.equal(options[0], '/api/feedback');
  assert.deepEqual(JSON.parse(options[1].body), { question: 'Q?', answer: 'A.' });
  assert.equal(options[1].headers['x-passcode'], 'good');
});
test('401 clears passcode; 429 and server failures have distinct reasons', async () => {
  const wrong = setup(async () => new Response('{}', { status: 401 }));
  assert.deepEqual(await wrong.ask('Q', 'A').result, { ok: false, reason: 'passcode-wrong' });
  assert.equal(wrong.passcode.cleared, true);
  assert.equal((await setup(async () => new Response('{}', { status: 429 })).ask('Q', 'A').result).reason, 'busy');
  for (const response of [new Response('{}', { status: 502 }), new Response('<x>', { status: 200 }), Response.json({ answered: true })]) {
    assert.equal((await setup(async () => response).ask('Q', 'A').result).reason, 'server');
  }
});
test('network error is offline', async () => {
  assert.equal((await setup(async () => { throw Error('secret'); }).ask('Q', 'A').result).reason, 'offline');
});
test('timeout aborts the request and resolves offline once', async () => {
  let timer; let signal;
  const client = setup((_url, init) => { signal = init.signal; return new Promise(() => {}); }, 'good', {
    setTimeout(callback) { timer = callback; return 1; }, clearTimeout() {}
  });
  const call = client.ask('Q', 'A');
  await Promise.resolve();
  timer();
  assert.deepEqual(await call.result, { ok: false, reason: 'offline', code: 'timeout' });
  assert.equal(signal.aborted, true);
});
test('abort resolves once and ignores a late reply', async () => {
  let release;
  const client = setup(() => new Promise(resolve => { release = () => resolve(Response.json(GOOD)); }));
  const call = client.ask('Q', 'A');
  await Promise.resolve();
  call.abort(); call.abort();
  assert.deepEqual(await call.result, { ok: false, reason: 'aborted' });
  release();
  await Promise.resolve();
  assert.deepEqual(await call.result, { ok: false, reason: 'aborted' });
});
