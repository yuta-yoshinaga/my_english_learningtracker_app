import test from 'node:test';
import assert from 'node:assert/strict';
import { createFeedbackClient } from '../public/js/speech/feedback-client.js';
import { getSpeechDiagnostics } from '../public/js/speech/diagnostics.js';
import { handle } from '../worker/index.js';

const GOOD = { answered: true, mistakes: [], corrected: 'I am fine.', comment: '伝わります。' };
const lost = () => { throw new TypeError('Load failed'); };
function setup(replies, timing = {}) {
  const sent = [];
  const client = createFeedbackClient({ passcode: { get: () => 'good', clear() {} }, ...timing,
    fetch: async (_path, options) => { sent.push(options); return replies[Math.min(sent.length, replies.length) - 1](options); } });
  return { sent, ask: () => client.ask('Secret question?', 'Secret answer.') };
}
const last = () => getSpeechDiagnostics('test').events.at(-1);

test('a connection that was lost is tried once more, with the same answer', async () => {
  const app = setup([lost, () => Response.json(GOOD)]);
  assert.deepEqual(await app.ask().result, { ok: true, feedback: GOOD });
  assert.equal(app.sent.length, 2);
  assert.equal(app.sent[1].body, app.sent[0].body);
  assert.equal(app.sent[1].headers['x-passcode'], 'good');
  assert.deepEqual([last().name, last().detail.result, last().detail.tries], ['feedback', 'ok', 2]);
});

test('without a network it gives up after the second try', async () => {
  const app = setup([lost]);
  assert.deepEqual(await app.ask().result, { ok: false, reason: 'offline', code: 'network' });
  assert.equal(app.sent.length, 2);
  assert.deepEqual([last().detail.result, last().detail.tries], ['network', 2]);
});

test('an answer from the server is never asked for twice', async () => {
  for (const [reply, expected] of [
    [() => new Response('{}', { status: 502 }), { ok: false, reason: 'server', code: 'http-502' }],
    [() => new Response('<html>', { status: 200 }), { ok: false, reason: 'server', code: 'reply' }],
    [() => Response.json({ answered: true }), { ok: false, reason: 'server', code: 'reply' }]]) {
    const app = setup([reply]);
    assert.deepEqual(await app.ask().result, expected);
    assert.equal(app.sent.length, 1);
    assert.equal(last().detail.result, expected.code);
  }
});

test('one time limit covers both tries and has its own code', async () => {
  let expire;
  let timers = 0;
  const app = setup([lost, () => new Promise(() => {})], { clearTimeout() {}, setTimeout(callback) { timers += 1; expire = callback; return 1; } });
  const { result } = app.ask();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(app.sent.length, 2);
  expire();
  assert.deepEqual(await result, { ok: false, reason: 'offline', code: 'timeout' });
  assert.equal(timers, 1);
  assert.equal(app.sent[1].signal.aborted, true);
});

test('an answer that was dropped is not sent again', async () => {
  let fail;
  const app = setup([() => new Promise((_resolve, reject) => { fail = () => reject(new TypeError('Load failed')); })]);
  const call = app.ask();
  await new Promise(resolve => setImmediate(resolve));
  call.abort();
  fail();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal((await call.result).reason, 'aborted');
  assert.equal(app.sent.length, 1);
});

test('diagnostics hold codes and counts, never words', async () => {
  await setup([lost]).ask().result;
  assert.equal(/Secret|Load failed/.test(JSON.stringify(getSpeechDiagnostics('test'))), false);
});

test('the server log names the kind of failure and the number of the model error, never a message', async t => {
  const lines = [];
  t.mock.method(console, 'error', (...parts) => lines.push(parts.join(' ')));
  const send = (path, type, body, run) => handle(new Request(`https://app.test${path}`, { method: 'POST', body,
    headers: { 'content-type': type, 'x-passcode': 'good' } }), { PASSCODE: 'good', LIMITER: { limit: async () => ({ success: true }) }, AI: { run } });
  const fails = message => async () => { throw Object.assign(new Error(message), { name: 'InferenceUpstreamError' }); };
  const body = JSON.stringify({ question: 'Secret question?', answer: 'Secret answer.' });
  await send('/api/feedback', 'application/json', body, fails('3040: no capacity for Secret answer.'));
  await send('/api/feedback', 'application/json', body, fails('Secret answer. 1234'));
  await send('/api/feedback', 'application/json', body, async () => ({ choices: [{ message: { content: 'Secret' } }] }));
  await send('/api/transcribe', 'audio/mp4', 'abc', fails('3040: Secret answer.'));
  assert.deepEqual(lines, ['feedback failed InferenceUpstreamError 3040', 'feedback failed InferenceUpstreamError',
    'feedback failed invalid-model-output', 'transcription failed InferenceUpstreamError 3040']);
});
