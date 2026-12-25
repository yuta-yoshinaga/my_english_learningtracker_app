import test from 'node:test';
import assert from 'node:assert/strict';
import { createRecognizer } from '../public/js/speech/recognizer.js';
import { createSpeaker, createSpeechPlayback } from '../public/js/speech/speaker.js';
import { createRecorder } from '../public/js/speech/recorder.js';
import { speechMessage } from '../public/js/ui/messages.js';

function clock() {
  let nextId = 0;
  const jobs = new Map();
  return {
    setTimeout(fn, ms) { const id = ++nextId; jobs.set(id, { fn, ms }); return id; },
    clearTimeout(id) { jobs.delete(id); },
    run(ms) { for (const [id, job] of [...jobs]) if (job.ms === ms) { jobs.delete(id); job.fn(); } },
    count() { return jobs.size; },
  };
}

test('deaf recognition recovers once only after cue completion', async () => {
  const time = clock();
  const instances = [];
  let cueResolve;
  const events = [];
  class Recognition { constructor() { instances.push(this); } start() { this.started = true; } abort() {} }
  const handle = createRecognizer({ Recognition, playCue: () => new Promise(resolve => { cueResolve = resolve; }), ...time })
    .listen({ onEvent: name => events.push(name) });
  instances[0].onstart();
  time.run(6000);
  assert.equal(instances.length, 1);
  assert.equal(instances[0].onresult, null);
  assert.equal(time.count(), 0);
  cueResolve(true);
  await Promise.resolve();
  assert.equal(time.count(), 1);
  time.run(200);
  await Promise.resolve();
  assert.equal(instances.length, 2);
  assert.equal(instances[1].started, true);
  assert.ok(events.includes('timeout'));
  assert.ok(events.includes('recovered'));
  instances[1].onresult({ results: [Object.assign([{ transcript: 'fresh' }], { isFinal: true })] });
  assert.deepEqual(await handle.result, { ok: true, transcript: 'fresh' });
});

test('aborting during cue cancels it and prevents every later start', async () => {
  const time = clock();
  let finishCue;
  let cancelled = 0;
  const instances = [];
  class Recognition { constructor() { instances.push(this); } start() {} abort() {} }
  const recognizer = createRecognizer({
    Recognition,
    playCue: () => new Promise(resolve => { finishCue = resolve; }),
    cancelCue: () => { cancelled++; finishCue?.(false); },
    ...time
  });
  const handle = recognizer.listen();
  instances[0].onstart();
  time.run(6000);
  handle.abort();
  assert.deepEqual(await handle.result, { ok: false, reason: 'aborted' });
  assert.equal(cancelled, 1);
  await Promise.resolve();
  time.run(200);
  await Promise.resolve();
  assert.equal(instances.length, 1);
});

test('recognizer returns transcript at limit and on ordinary error', async () => {
  const time = clock();
  let instance;
  class Recognition { constructor() { instance = this; } start() {} abort() {} }
  const handle = createRecognizer({ Recognition, ...time }).listen();
  instance.onresult({ results: [Object.assign([{ transcript: 'hello' }], { isFinal: false })] });
  time.run(20000);
  assert.deepEqual(await handle.result, { ok: true, transcript: 'hello' });
  const secondTime = clock();
  const second = createRecognizer({ Recognition, ...secondTime }).listen();
  instance.onresult({ results: [Object.assign([{ transcript: 'world' }], { isFinal: false })] });
  instance.onerror({ error: 'network' });
  assert.deepEqual(await second.result, { ok: true, transcript: 'world' });
  assert.equal(secondTime.count(), 0);
});

test('fatal recognition errors do not retry before onstart', async () => {
  const time = clock();
  const instances = [];
  class Recognition { constructor() { instances.push(this); } start() {} abort() {} }
  const handle = createRecognizer({ Recognition, ...time }).listen();
  instances[0].onerror({ error: 'not-allowed' });
  assert.deepEqual(await handle.result, { ok: false, reason: 'not-allowed' });
  assert.equal(instances.length, 1);
  assert.equal(time.count(), 0);
});

test('final recognition returns immediately and aborts if onend never arrives', async () => {
  const time = clock();
  let instance;
  let aborts = 0;
  class Recognition { constructor() { instance = this; } start() {} stop() {} abort() { aborts++; } }
  const handle = createRecognizer({ Recognition, ...time }).listen();
  instance.onresult({ results: [Object.assign([{ transcript: 'hello' }], { isFinal: true })] });
  assert.deepEqual(await handle.result, { ok: true, transcript: 'hello' });
  assert.equal(time.count(), 1);
  time.run(1000);
  assert.equal(aborts, 1);
});

test('relisten cancels old final cleanup before it can abort the new instance', async () => {
  const time = clock();
  const instances = [];
  class Recognition {
    constructor() { instances.push(this); }
    start() { this.started = true; }
    stop() {}
    abort() { this.aborts = (this.aborts || 0) + 1; }
  }
  const recognizer = createRecognizer({ Recognition, ...time });
  const first = recognizer.listen();
  instances[0].onresult({ results: [Object.assign([{ transcript: 'hello' }], { isFinal: true })] });
  assert.deepEqual(await first.result, { ok: true, transcript: 'hello' });
  assert.equal(time.count(), 1);
  const second = recognizer.listen();
  assert.equal(instances[0].aborts, 1);
  assert.equal(instances.length, 1);
  time.run(300);
  await Promise.resolve();
  assert.equal(instances[1].started, true);
  instances[0].onend?.();
  instances[0].onerror?.({ error: 'network' });
  time.run(1000);
  assert.equal(instances[1].aborts || 0, 0);
  assert.equal(time.count(), 1);
  second.abort();
  assert.deepEqual(await second.result, { ok: false, reason: 'aborted' });
  assert.equal(time.count(), 0);
});

test('stop fallback and all settling paths clear their session timers', async () => {
  const time = clock();
  let instance;
  class Recognition { constructor() { instance = this; } start() {} stop() {} abort() {} }
  const handle = createRecognizer({ Recognition, ...time }).listen();
  handle.stop();
  assert.equal(time.count(), 2);
  time.run(1500);
  assert.deepEqual(await handle.result, { ok: false, reason: 'no-speech' });
  assert.equal(time.count(), 0);
  void instance;
});

test('initial no-start uses one cue recovery', async () => {
  const time = clock();
  const instances = [];
  class Recognition { constructor() { instances.push(this); } start() {} abort() {} }
  const handle = createRecognizer({ Recognition, playCue: async () => false, ...time }).listen();
  time.run(45000);
  await Promise.resolve();
  time.run(200);
  await Promise.resolve();
  assert.equal(instances.length, 2);
  instances[1].onstart();
  time.run(10000);
  assert.deepEqual(await handle.result, { ok: false, reason: 'no-result' });
});

test('speaker uses only a default en-US voice', () => {
  const voices = [{ lang: 'en-US', default: false }, { lang: 'en-US', default: true }];
  let utterance;
  class Utterance { constructor() { utterance = this; } }
  createSpeaker({ synthesis: { getVoices: () => voices, speak() {}, cancel() {} }, Utterance, ...clock() }).speak('hello');
  assert.equal(utterance.voice, voices[1]);
});

test('speaker cue resolves only from utterance end with quiet cue settings', async () => {
  const time = clock();
  let utterance;
  class Utterance { constructor(text) { this.text = text; utterance = this; } }
  const speaker = createSpeaker({ synthesis: { speak() {}, cancel() {} }, Utterance, ...time });
  const cue = speaker.cue();
  assert.equal(utterance.text, 'Okay');
  assert.equal(utterance.volume, 0.2);
  assert.equal(utterance.rate, 1.4);
  assert.equal(utterance.lang, 'en-US');
  utterance.onend();
  assert.equal(await cue, true);
});

test('speaker cancels synthesis only while it is speaking or pending', () => {
  let cancels = 0;
  const synthesis = { speaking: false, pending: false, cancel() { cancels++; }, speak() {} };
  class Utterance {}
  const speaker = createSpeaker({ synthesis, Utterance });
  speaker.cancel();
  assert.equal(cancels, 0);
  synthesis.pending = true;
  assert.equal(speaker.isActive(), true);
  speaker.cancel();
  assert.equal(cancels, 1);
});

test('recognizer early end recovers with a fresh instance', async () => {
  const time = clock();
  const instances = [];
  class Recognition { constructor() { instances.push(this); } start() { this.starts = (this.starts || 0) + 1; } abort() {} }
  const handle = createRecognizer({ Recognition, playCue: async () => true, ...time }).listen();
  instances[0].onstart();
  instances[0].onend();
  await Promise.resolve();
  time.run(200);
  await Promise.resolve();
  assert.equal(instances.length, 2);
  instances[1].onstart();
  instances[1].onresult({ results: [Object.assign([{ transcript: 'kept' }], { isFinal: true })] });
  assert.deepEqual(await handle.result, { ok: true, transcript: 'kept' });
});

test('recovered attempt reports no-result after ten seconds', async () => {
  const time = clock();
  const instances = [];
  class Recognition { constructor() { instances.push(this); } start() {} abort() {} }
  const handle = createRecognizer({ Recognition, playCue: async () => false, ...time, getStoredSuccess: () => true }).listen();
  instances[0].onstart();
  time.run(6000);
  await Promise.resolve();
  time.run(200);
  await Promise.resolve();
  instances[1].onstart();
  time.run(10000);
  assert.deepEqual(await handle.result, { ok: false, reason: 'no-result' });
});

test('recognizer empty stop and empty final are no-speech; denied errors override transcript', async () => {
  let instance;
  class Recognition { constructor() { instance = this; } start() {} stop() {} abort() {} }
  const handle = createRecognizer({ Recognition, ...clock() }).listen();
  handle.stop();
  instance.onend();
  assert.deepEqual(await handle.result, { ok: false, reason: 'no-speech' });
  const next = createRecognizer({ Recognition, ...clock() }).listen();
  instance.onresult({ results: [Object.assign([{ transcript: '' }], { isFinal: true })] });
  assert.deepEqual(await next.result, { ok: false, reason: 'no-speech' });
  const last = createRecognizer({ Recognition, ...clock() }).listen();
  instance.onresult({ results: [Object.assign([{ transcript: 'kept' }], { isFinal: false })] });
  instance.onerror({ error: 'not-allowed' });
  assert.deepEqual(await last.result, { ok: false, reason: 'not-allowed' });
  const denied = createRecognizer({ Recognition, ...clock() }).listen();
  instance.onresult({ results: [Object.assign([{ transcript: 'ignored' }], { isFinal: false })] });
  instance.onerror({ error: 'service-not-allowed' });
  assert.deepEqual(await denied.result, { ok: false, reason: 'service-not-allowed' });
});

test('recognizer start exceptions release handlers and timers', async () => {
  const time = clock();
  let instance;
  class Recognition { constructor() { instance = this; } start() { throw Error('bad'); } abort() {} }
  const handle = createRecognizer({ Recognition, ...time }).listen();
  assert.deepEqual(await handle.result, { ok: false, reason: 'aborted' });
  assert.equal(time.count(), 0);
  assert.equal(instance.onstart, null);
});

test('speaker watchdog calls onEnd once and contains unsupported/throwing speak', () => {
  const time = clock();
  const utterances = [];
  let voiceAssignments = 0;
  class Utterance { constructor(text) { this.text = text; utterances.push(this); } }
  const synthesis = { getVoices: () => [], set onvoiceschanged(fn) { voiceAssignments++; this.listener = fn; }, cancel() {}, speak() {} };
  const speaker = createSpeaker({ synthesis, Utterance, ...time });
  let ended = 0;
  assert.equal(speaker.speak('hello', { onEnd: () => ended++ }), true);
  time.run(10000);
  assert.equal(ended, 1);
  speaker.speak('again');
  assert.equal(voiceAssignments, 0);
  utterances[1].onend();
  assert.equal(ended, 1);
  const unsupported = createSpeaker({});
  assert.equal(unsupported.speak('x'), false);
  const broken = createSpeaker({ synthesis: { cancel() {}, speak() { throw Error(); } }, Utterance, ...clock() });
  assert.equal(broken.speak('x'), false);
});

test('shared playback stops capture before speaking', () => {
  const calls = [];
  const playback = createSpeechPlayback({
    stopCapture: () => calls.push('stop'),
    speaker: { speak: text => calls.push(text) }
  });
  playback.speak('model answer');
  assert.deepEqual(calls, ['stop', 'model answer']);
});

test('recorder resolves after onstop, keeps tracks until flush, and revokes previous URLs', async () => {
  let recorder;
  let trackStops = 0;
  let revoked = 0;
  class MediaRecorder { static isTypeSupported() { return false; } constructor() { recorder = this; this.state = 'inactive'; } start() { this.state = 'recording'; } stop() { this.state = 'inactive'; } }
  let urls = 0;
  const api = createRecorder({ mediaDevices: { getUserMedia: async () => ({ getTracks: () => [{ stop() { trackStops++; } }] }) }, MediaRecorder, URL: { createObjectURL: () => `blob:${++urls}`, revokeObjectURL() { revoked++; } }, Blob });
  assert.deepEqual(await api.start(), { ok: true });
  let done = false;
  const stopped = api.stop().then(url => { done = true; return url; });
  assert.equal(done, false);
  recorder.ondataavailable({ data: new Blob(['audio']) });
  recorder.state = 'inactive';
  recorder.onstop();
  assert.equal(await stopped, 'blob:1');
  assert.equal(trackStops, 1);
  await api.start();
  const secondStop = api.stop();
  recorder.ondataavailable({ data: new Blob(['audio']) });
  recorder.onstop();
  await secondStop;
  assert.equal(revoked, 1);
  api.dispose();
  assert.equal(revoked, 2);
});

test('recorder aborts pending permission and maps getUserMedia errors', async () => {
  let resolveMedia;
  let stops = 0;
  class MediaRecorder { static isTypeSupported() { return false; } }
  const api = createRecorder({ mediaDevices: { getUserMedia: () => new Promise(resolve => { resolveMedia = resolve; }) }, MediaRecorder, URL, Blob });
  const starting = api.start();
  api.dispose();
  resolveMedia({ getTracks: () => [{ stop() { stops++; } }] });
  assert.deepEqual(await starting, { ok: false, reason: 'aborted' });
  assert.equal(stops, 1);
  let resolveSecond;
  let secondTrackStops = 0;
  const waiting = createRecorder({ mediaDevices: { getUserMedia: () => new Promise(resolve => { resolveSecond = resolve; }) }, MediaRecorder, URL, Blob });
  const waitingStart = waiting.start();
  await waiting.stop();
  resolveSecond({ getTracks: () => [{ stop() { secondTrackStops++; } }] });
  assert.deepEqual(await waitingStart, { ok: false, reason: 'aborted' });
  assert.equal(secondTrackStops, 1);
  for (const [name, reason] of [['NotAllowedError', 'not-allowed'], ['NotFoundError', 'no-microphone'], ['OtherError', 'failed']]) {
    const failed = createRecorder({ mediaDevices: { getUserMedia: async () => { throw Object.assign(Error(), { name }); } }, MediaRecorder, URL, Blob });
    assert.deepEqual(await failed.start(), { ok: false, reason });
  }
});

test('recorder cancels a second pending permission request after a completed recording', async () => {
  let resolveMedia;
  let next = 0;
  let active;
  const stopped = [];
  class MediaRecorder {
    static isTypeSupported() { return false; }
    constructor() { active = this; this.state = 'inactive'; }
    start() { this.state = 'recording'; }
    stop() { this.state = 'inactive'; this.onstop?.(); }
  }
  const api = createRecorder({ mediaDevices: { getUserMedia: () => {
    next++;
    if (next === 1) return Promise.resolve({ getTracks: () => [{ stop() {} }] });
    return new Promise(resolve => { resolveMedia = resolve; });
  } }, MediaRecorder, URL, Blob });
  await api.start();
  const firstStop = api.stop();
  active.ondataavailable({ data: new Blob(['one']) });
  active.onstop();
  await firstStop;
  const pending = api.start();
  await api.stop();
  resolveMedia({ getTracks: () => [{ stop() { stopped.push(true); } }] });
  assert.deepEqual(await pending, { ok: false, reason: 'aborted' });
  assert.deepEqual(stopped, [true]);
});

test('late stop from an older recording cannot stop a newer stream', async () => {
  const recorders = [];
  const tracks = [];
  class MediaRecorder {
    static isTypeSupported() { return false; }
    constructor(stream) { this.stream = stream; this.state = 'inactive'; recorders.push(this); }
    start() { this.state = 'recording'; }
    stop() { this.state = 'inactive'; }
  }
  let streamId = 0;
  const recorder = createRecorder({
    mediaDevices: { getUserMedia: async () => {
      const id = ++streamId;
      const track = { stopped: false, stop() { this.stopped = true; } };
      tracks.push(track);
      return { id, getTracks: () => [track] };
    } },
    MediaRecorder,
    URL: { createObjectURL: () => 'blob:test', revokeObjectURL() {} },
    Blob
  });
  await recorder.start();
  const firstStop = recorder.stop();
  const secondStart = recorder.start();
  recorders[0].onstop();
  await firstStop;
  await secondStart;
  assert.equal(recorders.length, 2);
  recorders[0].onstop?.();
  assert.equal(tracks[1].stopped, false);
});

test('recorder stops tracks when constructor throws', async () => {
  let stopped = 0;
  class BrokenRecorder { static isTypeSupported() { return false; } constructor() { throw Error(); } }
  const api = createRecorder({ mediaDevices: { getUserMedia: async () => ({ getTracks: () => [{ stop() { stopped++; } }] }) }, MediaRecorder: BrokenRecorder, URL, Blob });
  assert.deepEqual(await api.start(), { ok: false, reason: 'failed' });
  assert.equal(stopped, 1);
});

test('every emitted speech and recorder reason has a message and user abort is silent', () => {
  const reasons = [
    'unsupported', 'aborted', 'network', 'not-allowed', 'service-not-allowed',
    'audio-capture', 'no-speech', 'timeout', 'recorder-failed',
    'recorder-no-microphone', 'recorder-not-allowed', 'recorder-aborted', 'recorder-unsupported'
  ];
  for (const reason of reasons) {
    assert.equal(typeof speechMessage(reason), 'string');
    assert.notEqual(speechMessage(reason), speechMessage('unknown-emitted-reason'), reason);
    assert.ok(reason.endsWith('aborted') || speechMessage(reason).length > 0, reason);
  }
  assert.equal(speechMessage('recorder-aborted'), '');
});
