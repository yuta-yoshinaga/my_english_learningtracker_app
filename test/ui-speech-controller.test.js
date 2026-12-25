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
  assert.ok(app.calls.filter(call => call === 'recorder.stop').length >= 2);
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
