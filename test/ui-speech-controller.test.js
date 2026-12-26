import test from 'node:test';
import assert from 'node:assert/strict';
import { createSpeechController } from '../public/js/ui/speech-controller.js';

function setup() {
  const pending = [];
  const calls = [];
  const recognizer = {
    listen(options) {
      const result = new Promise(resolve => pending.push({ options, resolve }));
      const handle = { result, stop() { calls.push('recognizer.stop'); }, abort() { calls.push('recognizer.abort'); } };
      return handle;
    }
  };
  let startResolve;
  const recorder = {
    start() {
      calls.push('recorder.start');
      return new Promise(resolve => { startResolve = resolve; });
    },
    stop() { calls.push('recorder.stop'); return Promise.resolve(null); }
  };
  const speaker = { cancel() { calls.push('speaker.cancel'); }, speak() { calls.push('speaker.speak'); } };
  const changes = [];
  const transcripts = [];
  const controller = createSpeechController({ recognizer, recorder, speaker,
    onMode: mode => changes.push(mode), onTranscript: text => transcripts.push(text) });
  return { controller, pending, calls, changes, transcripts,
    resolveStart(value) { startResolve(value); } };
}

test('recording then speak aborts recording and enters listening', async () => {
  const app = setup();
  const starting = app.controller.record();
  app.resolveStart({ ok: true });
  await starting;
  await app.controller.finishRecording();
  app.controller.listen();
  assert.equal(app.controller.mode, 'listening');
  assert.ok(app.calls.includes('recorder.stop'));
});

test('leaving while microphone permission is pending invalidates its attempt', async () => {
  const app = setup();
  const starting = app.controller.record();
  app.controller.leave();
  app.resolveStart({ ok: true });
  await starting;
  assert.equal(app.controller.mode, 'idle');
  assert.equal(app.calls.filter(call => call === 'recorder.stop').length, 1);
});

test('play ends listening before speaking', () => {
  const app = setup();
  app.controller.listen();
  app.controller.play('sample');
  assert.equal(app.controller.mode, 'idle');
  assert.equal(app.calls.at(-1), 'speaker.speak');
});

test('late recognition results from an older token are ignored', async () => {
  const app = setup();
  app.controller.listen();
  const first = app.pending[0];
  app.controller.leave();
  app.controller.listen();
  first.resolve({ ok: true, transcript: 'stale' });
  await Promise.resolve();
  assert.deepEqual(app.transcripts, []);
});

test('active playback delays recognition by 300ms and stop cancels the wait', () => {
  const jobs = new Map();
  let next = 0;
  const pending = [];
  const recognizer = {
    listen() {
      pending.push(true);
      return { result: new Promise(() => {}), abort() {}, stop() {} };
    }
  };
  const speaker = { cancel() {}, speak() {}, isActive: () => true };
  const controller = createSpeechController({ recognizer,
    recorder: { stop() {}, start: async () => ({ ok: true }) }, speaker,
    setTimeout(fn, ms) { const id = ++next; jobs.set(id, { fn, ms }); return id; },
    clearTimeout(id) { jobs.delete(id); } });
  controller.listen();
  assert.equal(pending.length, 0);
  assert.equal([...jobs.values()][0].ms, 300);
  controller.listen();
  assert.equal(jobs.size, 0);
  assert.equal(pending.length, 0);
});

test('recognition starts synchronously when no playback or older instance is active', () => {
  let called = false;
  const recognizer = { listen() { called = true; return { result: new Promise(() => {}), abort() {}, stop() {} }; } };
  const controller = createSpeechController({ recognizer, recorder: { stop() {}, start: async () => ({ ok: true }) },
    speaker: { cancel() {}, speak() {}, isActive: () => false } });
  controller.listen();
  assert.equal(called, true);
});

test('double taps do not create multiple active listening attempts', () => {
  const app = setup();
  app.controller.listen();
  app.controller.listen();
  app.controller.listen();
  assert.equal(app.pending.length, 1);
  assert.ok(app.calls.includes('recognizer.stop'));
  assert.ok(!app.calls.includes('recognizer.abort'));
});

test('stopping keeps what was already said', async () => {
  const heard = [];
  let settle;
  let aborted = false;
  const handle = {
    result: new Promise(resolve => { settle = resolve; }),
    stop: () => settle({ ok: true, transcript: 'I think so' }),
    abort: () => { aborted = true; }
  };
  const controller = createSpeechController({
    recognizer: { listen: () => handle },
    recorder: { start: async () => ({ ok: true }), stop: async () => null },
    speaker: { speak() {}, cancel() {} },
    onTranscript: text => heard.push(text)
  });
  controller.listen();
  controller.listen();
  await handle.result;
  await Promise.resolve();
  assert.deepEqual(heard, ['I think so']);
  assert.equal(aborted, false);
  assert.equal(controller.mode, 'idle');
});

test('late recording start never stops the newer shared recorder attempt', async () => {
  let resolveFirst;
  let resolveSecond;
  let starts = 0;
  let stops = 0;
  const recorder = {
    start() {
      starts += 1;
      return new Promise(resolve => { if (starts === 1) resolveFirst = resolve; else resolveSecond = resolve; });
    },
    stop() { stops += 1; return Promise.resolve(null); }
  };
  const controller = createSpeechController({ recognizer: {}, recorder, speaker: { cancel() {}, speak() {} } });
  const first = controller.record();
  controller.cancelCapture();
  const second = controller.record();
  const stopsAfterCancel = stops;
  resolveFirst({ ok: false, reason: 'aborted' });
  await first;
  assert.equal(stops, stopsAfterCancel);
  resolveSecond({ ok: true });
  await second;
  assert.equal(controller.mode, 'recording');
  assert.equal(stops, stopsAfterCancel);
});

test('cancelCapture is inert while idle and leaves speaker playback alone', () => {
  const app = setup();
  app.controller.cancelCapture();
  assert.deepEqual(app.calls, []);
  app.controller.play('hello');
  const before = app.calls.filter(call => call === 'speaker.cancel').length;
  app.controller.cancelCapture();
  assert.equal(app.calls.filter(call => call === 'speaker.cancel').length, before);
});

test('unexpected recording release leaves recording mode and shows the saved clip', async () => {
  let onUnexpectedStop;
  const recorded = [];
  const recorder = {
    setOnUnexpectedStop(callback) { onUnexpectedStop = callback; },
    start: async () => ({ ok: true }),
    stop: async () => null
  };
  const controller = createSpeechController({ recognizer: {}, recorder,
    speaker: { cancel() {}, speak() {} }, onRecorded: url => recorded.push(url) });
  await controller.record();
  onUnexpectedStop('blob:clip');
  assert.equal(controller.mode, 'idle');
  assert.deepEqual(recorded, ['blob:clip']);
});


test('recognition waits for recorder release plus the settling delay', () => {
  const jobs = new Map();
  let next = 0;
  let busy = true;
  let starts = 0;
  const recognizer = { listen() { starts++; return { result: new Promise(() => {}), abort() {}, stop() {} }; } };
  const controller = createSpeechController({ recognizer,
    recorder: { isBusy: () => busy, stop() {}, start: async () => ({ ok: true }) },
    speaker: { cancel() {}, speak() {}, isActive: () => false },
    setTimeout(fn, ms) { const id = ++next; jobs.set(id, { fn, ms }); return id; },
    clearTimeout(id) { jobs.delete(id); }
  });
  controller.listen();
  assert.equal(starts, 0);
  busy = false;
  const [firstId, first] = [...jobs.entries()][0];
  jobs.delete(firstId);
  first.fn();
  assert.equal(starts, 0);
  const [secondId, second] = [...jobs.entries()][0];
  jobs.delete(secondId);
  assert.equal(second.ms, 300);
  second.fn();
  assert.equal(starts, 1);
});

test('a recorded take is offered for playback even when it could not be transcribed', async () => {
  const events = [];
  let options;
  let settle;
  const controller = createSpeechController({
    recognizer: { manualStop: true, listen(value) { options = value;
      return { result: new Promise(resolve => { settle = resolve; }), stop() {}, abort() {} }; } },
    recorder: { stop: async () => null }, speaker: { cancel() {}, speak() {} },
    onMode: (mode, message) => events.push([mode, message]), onVoice: url => events.push(['voice', url]) });
  controller.listen();
  options.onEvent('onstart', {});
  options.onEvent('transcribing', {});
  settle({ ok: false, reason: 'offline', url: 'blob:take' });
  await new Promise(resolve => setImmediate(resolve));
  assert.match(events[1][1], /止める/);
  assert.equal(events[2][0], 'transcribing');
  assert.deepEqual(events.slice(3), [['idle', 'offline'], ['voice', 'blob:take']]);
});
