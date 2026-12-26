import test from 'node:test';
import assert from 'node:assert/strict';
import { clientKey, handle } from '../worker/index.js';

function setup(overrides = {}) {
  const calls = [];
  const env = {
    PASSCODE: 'right-code',
    LIMITER: { limit: async ({ key }) => { calls.push(['limit', key]); return { success: true }; } },
    AI: { run: async (_model, input) => { calls.push(['ai', input]); return { text: ' Hello there. ' }; } },
    ASSETS: { fetch: async () => new Response('asset') },
    ...overrides
  };
  const send = (path, { passcode = 'right-code', method = 'POST', body = 'abc', headers = {} } = {}) =>
    handle(new Request(`https://app.test${path}`, { method, body: method === 'GET' ? undefined : body,
      headers: { 'content-type': 'audio/mp4', 'x-passcode': passcode, ...headers } }), env);
  return { calls, send, aiCalls: () => calls.filter(([name]) => name === 'ai') };
}

test('a clip with the right passcode is transcribed without a hint of the answer', async () => {
  const app = setup();
  const response = await app.send('/api/transcribe');
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { text: 'Hello there.' });
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const [[, input]] = app.aiCalls();
  assert.equal(atob(input.audio), 'abc');
  assert.equal(input.language, 'en');
  assert.equal('initial_prompt' in input || 'prefix' in input, false);
});

test('a wrong, missing or unset passcode never reaches the model', async () => {
  const app = setup();
  assert.equal((await app.send('/api/transcribe', { passcode: 'wrong' })).status, 401);
  assert.equal((await app.send('/api/transcribe', { passcode: '' })).status, 401);
  assert.equal((await app.send('/api/check', { passcode: 'wrong' })).status, 401);
  assert.equal((await app.send('/api/check')).status, 204);
  assert.equal(app.aiCalls().length, 0);
  for (const PASSCODE of [undefined, '']) {
    const open = setup({ PASSCODE });
    assert.equal((await open.send('/api/transcribe', { passcode: '' })).status, 503);
    assert.equal(open.aiCalls().length, 0);
  }
});

test('the rate limit comes before the passcode check so guessing is limited', async () => {
  const app = setup({ LIMITER: { limit: async () => ({ success: false }) } });
  assert.equal((await app.send('/api/check', { passcode: 'wrong' })).status, 429);
  assert.equal((await app.send('/api/transcribe')).status, 429);
  assert.equal(app.aiCalls().length, 0);
});

test('oversized, empty and non-audio bodies are refused', async () => {
  const app = setup();
  assert.equal((await app.send('/api/transcribe', { body: new Uint8Array(3 * 1024 * 1024 + 1) })).status, 413);
  assert.equal((await app.send('/api/transcribe', { headers: { 'content-length': '99999999' } })).status, 413);
  assert.equal((await app.send('/api/transcribe', { body: '' })).status, 400);
  assert.equal((await app.send('/api/transcribe', { headers: { 'content-type': 'text/plain' } })).status, 415);
  assert.equal(app.aiCalls().length, 0);
});

test('large clips survive base64 encoding', async () => {
  const app = setup();
  const body = new Uint8Array(100000).map((_, index) => index % 251);
  await app.send('/api/transcribe', { body });
  assert.equal(app.aiCalls()[0][1].audio, Buffer.from(body).toString('base64'));
});

test('model failures, unknown paths and other methods get clear statuses', async t => {
  t.mock.method(console, 'error', () => {});
  const broken = setup({ AI: { run: async () => { throw new Error('down'); } } });
  assert.equal((await broken.send('/api/transcribe')).status, 502);
  const app = setup();
  assert.equal((await app.send('/api/other')).status, 404);
  assert.equal((await app.send('/api/transcribe', { method: 'GET' })).status, 405);
  assert.equal(await (await app.send('/missing', { method: 'GET' })).text(), 'asset');
});

test('addresses of one IPv6 network share a rate limit', () => {
  assert.equal(clientKey('2001:db8:1:2:aaaa:bbbb:cccc:dddd'), '2001:db8:1:2');
  assert.equal(clientKey('2001:0DB8:0001:0002::5'), '2001:db8:1:2');
  assert.equal(clientKey('2001:db8::5'), '2001:db8:0:0');
  assert.equal(clientKey('203.0.113.7'), '203.0.113.7');
  assert.equal(clientKey(null), 'unknown');
});
