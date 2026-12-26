import test from 'node:test';
import assert from 'node:assert/strict';
import { createCloudRecognizer } from '../public/js/speech/cloud-recognizer.js';
import { createPasscode } from '../public/js/speech/passcode.js';

const tick = () => new Promise(resolve => setImmediate(resolve));

function setup({ code = 'abc', respond = async () => Response.json({ text: 'Hello.' }), start = { ok: true },
  url = 'blob:take' } = {}) {
  const calls = [];
  const jobs = new Map();
  let next = 0;
  let unexpected;
  let saved = code;
  const recorder = { supported: true, start: async () => { calls.push('start'); return start; },
    stop: async () => { calls.push('stop'); return url; },
    recording: () => new Blob(['voice'], { type: 'audio/mp4' }),
    setOnUnexpectedStop: callback => { unexpected = callback; } };
  const requests = [];
  const recognizer = createCloudRecognizer({ recorder,
    passcode: { get: () => saved, clear: () => { saved = ''; } },
    fetch: (path, options) => { requests.push({ path, ...options }); return respond(options); },
    setTimeout: (fn, ms) => { jobs.set(++next, { fn, ms }); return next; }, clearTimeout: id => jobs.delete(id) });
  const events = [];
  const listen = () => recognizer.listen({ onEvent: name => events.push(name) });
  const run = ms => { for (const [id, job] of [...jobs]) if (job.ms === ms) { jobs.delete(id); job.fn(); } };
  return { listen, calls, events, requests, run, jobs, code: () => saved, unexpected: value => unexpected(value) };
}

test('stop sends the take and returns its text and playback address', async () => {
  const app = setup();
  const handle = app.listen();
  await tick();
  assert.deepEqual(app.events, ['tap', 'onstart']);
  handle.stop();
  assert.deepEqual(await handle.result, { ok: true, transcript: 'Hello.', url: 'blob:take' });
  assert.equal(app.requests[0].path, '/api/transcribe');
  assert.equal(app.requests[0].headers['x-passcode'], 'abc');
  assert.equal(app.requests[0].headers['content-type'], 'audio/mp4');
  assert.equal(app.jobs.size, 0);
});

test('without a passcode the microphone is never opened', async () => {
  const app = setup({ code: '' });
  assert.deepEqual(await app.listen().result, { ok: false, reason: 'passcode' });
  assert.deepEqual(app.calls, []);
});

for (const [status, reason] of [[401, 'passcode-wrong'], [429, 'busy'], [502, 'server'], [503, 'server']]) {
  test(`status ${status} is reported as ${reason} and keeps the take playable`, async () => {
    const app = setup({ respond: async () => new Response('{}', { status }) });
    const handle = app.listen();
    await tick();
    handle.stop();
    assert.deepEqual(await handle.result, { ok: false, reason, url: 'blob:take' });
    assert.equal(app.code(), status === 401 ? '' : 'abc');
  });
}

test('silence, a lost connection, a slow server and an empty recording have distinct reasons', async () => {
  const silent = setup({ respond: async () => Response.json({ text: ' ' }) });
  let handle = silent.listen();
  await tick();
  handle.stop();
  assert.equal((await handle.result).reason, 'no-speech');

  const lost = setup({ respond: async () => { throw new TypeError('offline'); } });
  handle = lost.listen();
  await tick();
  handle.stop();
  assert.equal((await handle.result).reason, 'offline');

  const slow = setup({ respond: () => new Promise(() => {}) });
  handle = slow.listen();
  await tick();
  handle.stop();
  await tick();
  slow.run(25000);
  assert.equal((await handle.result).reason, 'offline');
  assert.equal(slow.requests[0].signal.aborted, true);

  const empty = setup({ url: null });
  handle = empty.listen();
  await tick();
  handle.stop();
  assert.equal((await handle.result).reason, 'no-data');
  assert.equal(empty.requests.length, 0);
});

test('leaving at any stage releases the microphone and sends or returns nothing', async () => {
  const early = setup();
  let handle = early.listen();
  handle.abort();
  assert.equal((await handle.result).reason, 'aborted');
  await tick();
  assert.deepEqual(early.calls, ['start', 'stop']);
  assert.deepEqual(early.events, ['tap']);

  const recording = setup();
  handle = recording.listen();
  await tick();
  handle.abort();
  await tick();
  assert.deepEqual(recording.calls, ['start', 'stop']);
  assert.equal(recording.requests.length, 0);

  const sending = setup({ respond: () => new Promise(() => {}) });
  handle = sending.listen();
  await tick();
  handle.stop();
  await tick();
  handle.stop();
  assert.equal((await handle.result).reason, 'aborted');
  assert.equal(sending.requests[0].signal.aborted, true);
});

test('a take is sent after one minute and when iOS ends the capture itself', async () => {
  const long = setup();
  let handle = long.listen();
  await tick();
  long.run(60000);
  assert.equal((await handle.result).ok, true);
  const cut = setup();
  handle = cut.listen();
  await tick();
  cut.unexpected('blob:take');
  assert.equal((await handle.result).ok, true);
  assert.equal(cut.requests.length, 1);
});

test('a refused microphone points to the microphone setting', async () => {
  const app = setup({ start: { ok: false, reason: 'not-allowed' } });
  assert.deepEqual(await app.listen().result, { ok: false, reason: 'recorder-not-allowed' });
});

function memoryStorage() {
  const data = new Map();
  return { data, getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key) };
}

test('a checked passcode is normalized, remembered and can be cleared', async () => {
  const storage = memoryStorage();
  const sent = [];
  const make = () => createPasscode({ getStorage: () => storage,
    fetch: async (path, options) => { sent.push([path, options.headers['x-passcode']]); return new Response(null, { status: 204 }); } });
  const passcode = make();
  assert.equal(await passcode.save(' Ａbc-Def '), 'ok');
  assert.deepEqual(sent, [['/api/check', 'abc-def']]);
  assert.equal(make().get(), 'abc-def');
  passcode.clear();
  assert.equal(make().get(), '');
});

test('a failed check stores nothing and says why', async () => {
  const storage = memoryStorage();
  for (const [status, expected] of [[401, 'passcode-wrong'], [429, 'busy'], [503, 'server']]) {
    const passcode = createPasscode({ getStorage: () => storage, fetch: async () => new Response(null, { status }) });
    assert.equal(await passcode.save('abc'), expected);
  }
  const passcode = createPasscode({ getStorage: () => storage, fetch: async () => { throw new TypeError('x'); } });
  assert.equal(await passcode.save('abc'), 'offline');
  assert.equal(await passcode.save('あいことば'), 'passcode-wrong');
  assert.equal(storage.data.size, 0);
});

test('a passcode still works for the visit when storage is blocked', async () => {
  const passcode = createPasscode({ getStorage: () => { throw Error('blocked'); },
    fetch: async () => new Response(null, { status: 204 }) });
  assert.equal(await passcode.save('abc'), 'ok');
  assert.equal(passcode.get(), 'abc');
});
