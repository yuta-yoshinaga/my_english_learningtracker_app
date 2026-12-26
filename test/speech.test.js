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

function advancingClock() {
  let now = 0;
  let nextId = 0;
  const jobs = new Map();
  return {
    now: () => now,
    setTimeout(fn, ms) { const id = ++nextId; jobs.set(id, { fn, at: now + ms }); return id; },
    clearTimeout(id) { jobs.delete(id); },
    advance(ms) {
      const end = now + ms;
      while (true) {
        const next = [...jobs.entries()].filter(([, job]) => job.at <= end)
          .sort((a, b) => a[1].at - b[1].at)[0];
        if (!next) break;
        const [id, job] = next;
        jobs.delete(id);
        now = job.at;
        job.fn();
      }
      now = end;
    }
  };
}

async function resultIfSettled(handle) {
  return Promise.race([handle.result, Promise.resolve(Symbol.for('pending'))]);
}

test('recognizer gives silence six seconds, or twelve after speech start, from first start', async () => {
  const time = advancingClock();
  let instance;
  class Recognition { constructor() { instance = this; } start() {} abort() {} }
  const handle = createRecognizer({ Recognition, ...time }).listen();
  instance.onstart();
  instance.onaudiostart();
  time.advance(5999);
  assert.equal(await resultIfSettled(handle), Symbol.for('pending'));
  time.advance(1);
  assert.deepEqual(await resultIfSettled(handle), { ok: false, reason: 'no-result' });
  handle.abort();

  const speechTime = advancingClock();
  const speechHandle = createRecognizer({ Recognition, ...speechTime }).listen();
  instance.onstart();
  speechTime.advance(5000);
  instance.onspeechstart();
  speechTime.advance(6999);
  assert.equal(await resultIfSettled(speechHandle), Symbol.for('pending'));
  speechTime.advance(1);
  assert.deepEqual(await resultIfSettled(speechHandle), { ok: false, reason: 'no-result' });
  speechHandle.abort();
});

test('interim silence gets four seconds and repeated interim results retain the twenty second cap', async () => {
  const time = advancingClock();
  let instance;
  class Recognition { constructor() { instance = this; } start() {} abort() {} }
  const handle = createRecognizer({ Recognition, ...time }).listen();
  instance.onstart();
  instance.onresult({ results: [Object.assign([{ transcript: 'interim' }], { isFinal: false })] });
  time.advance(3999);
  assert.equal(await resultIfSettled(handle), Symbol.for('pending'));
  time.advance(1);
  assert.deepEqual(await resultIfSettled(handle), { ok: true, transcript: 'interim' });
  handle.abort();

  const totalTime = advancingClock();
  const second = createRecognizer({ Recognition, ...totalTime }).listen();
  instance.onstart();
  for (let i = 1; i <= 6; i++) {
    totalTime.advance(3000);
    instance.onresult({ results: [Object.assign([{ transcript: `words ${i}` }], { isFinal: false })] });
  }
  totalTime.advance(2000);
  assert.deepEqual(await resultIfSettled(second), { ok: true, transcript: 'words 6' });
  second.abort();
});

test('recognizer returns transcript at limit and on ordinary error', async () => {
  const time = clock();
  let instance;
  class Recognition { constructor() { instance = this; } start() {} abort() {} }
  const handle = createRecognizer({ Recognition, ...time }).listen();
  instance.onresult({ results: [Object.assign([{ transcript: 'hello' }], { isFinal: false })] });
  instance.onend();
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

test('final recognition returns without stopping and aborts only after the onend grace period', async () => {
  const time = clock();
  let instance;
  let aborts = 0;
  let stops = 0;
  class Recognition { constructor() { instance = this; } start() {} stop() { stops++; } abort() { aborts++; } }
  const handle = createRecognizer({ Recognition, ...time }).listen();
  instance.onresult({ results: [Object.assign([{ transcript: 'hello' }], { isFinal: true })] });
  assert.deepEqual(await handle.result, { ok: true, transcript: 'hello' });
  assert.equal(time.count(), 1);
  time.run(3000);
  assert.equal(aborts, 1);
  assert.equal(stops, 0);
});

test('interim silence settles after four seconds and the total cap remains twenty seconds', async () => {
  const time = clock();
  let instance;
  let aborts = 0;
  class Recognition { constructor() { instance = this; } start() {} abort() { aborts++; } }
  const handle = createRecognizer({ Recognition, ...time }).listen();
  instance.onstart();
  instance.onresult({ results: [Object.assign([{ transcript: 'interim' }], { isFinal: false })] });
  time.run(4000);
  assert.deepEqual(await handle.result, { ok: true, transcript: 'interim' });
  assert.equal(aborts, 1);

  const totalTime = clock();
  const second = createRecognizer({ Recognition, ...totalTime }).listen();
  instance.onstart();
  instance.onresult({ results: [Object.assign([{ transcript: 'still speaking' }], { isFinal: false })] });
  totalTime.run(20000);
  assert.deepEqual(await second.result, { ok: true, transcript: 'still speaking' });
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
  assert.equal(time.count(), 1);
  time.run(1500);
  assert.deepEqual(await handle.result, { ok: false, reason: 'no-speech' });
  assert.equal(time.count(), 0);
  void instance;
});

test('stop fallback aborts an ended-less instance and distinguishes later deaf sessions', async () => {
  const time = advancingClock();
  const instances = [];
  class Recognition {
    constructor() { instances.push(this); this.aborts = 0; }
    start() {}
    stop() {}
    abort() { this.aborts += 1; }
  }
  const recognizer = createRecognizer({ Recognition, ...time });
  const first = recognizer.listen();
  instances[0].onstart();
  first.stop();
  time.advance(1500);
  assert.deepEqual(await first.result, { ok: false, reason: 'no-speech' });
  assert.equal(instances[0].aborts, 1);
  const second = recognizer.listen();
  instances[1].onstart();
  second.stop();
  time.advance(1500);
  assert.deepEqual(await second.result, { ok: false, reason: 'no-result' });
  assert.equal(instances[1].aborts, 1);
});

test('speaker uses only a default en-US voice', () => {
  const voices = [{ lang: 'en-US', default: false }, { lang: 'en-US', default: true }];
  let utterance;
  class Utterance { constructor() { utterance = this; } }
  const speaker = createSpeaker({ synthesis: { getVoices: () => voices, speak() {}, cancel() {} },
    Utterance, ...clock() });
  speaker.speak('hello');
  assert.equal(utterance.voice, voices[1]);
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
  const synthesis = {
    getVoices: () => [],
    set onvoiceschanged(fn) { voiceAssignments++; this.listener = fn; },
    cancel() {},
    speak() {}
  };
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
  class MediaRecorder {
    static isTypeSupported() { return false; }
    constructor() { recorder = this; this.state = 'inactive'; }
    start() { this.state = 'recording'; }
    stop() { this.state = 'inactive'; }
  }
  let urls = 0;
  const api = createRecorder({
    mediaDevices: { getUserMedia: async () => ({ getTracks: () => [{ stop() { trackStops++; } }] }) },
    MediaRecorder,
    URL: { createObjectURL: () => `blob:${++urls}`, revokeObjectURL() { revoked++; } },
    Blob
  });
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
  // biome-ignore lint/complexity/noStaticOnlyClass: it stands in for the browser class.
  class MediaRecorder { static isTypeSupported() { return false; } }
  const api = createRecorder({
    mediaDevices: { getUserMedia: () => new Promise(resolve => { resolveMedia = resolve; }) },
    MediaRecorder, URL, Blob
  });
  const starting = api.start();
  api.dispose();
  resolveMedia({ getTracks: () => [{ stop() { stops++; } }] });
  assert.deepEqual(await starting, { ok: false, reason: 'aborted' });
  assert.equal(stops, 1);
  let resolveSecond;
  let secondTrackStops = 0;
  const waiting = createRecorder({
    mediaDevices: { getUserMedia: () => new Promise(resolve => { resolveSecond = resolve; }) },
    MediaRecorder, URL, Blob
  });
  const waitingStart = waiting.start();
  await waiting.stop();
  resolveSecond({ getTracks: () => [{ stop() { secondTrackStops++; } }] });
  assert.deepEqual(await waitingStart, { ok: false, reason: 'aborted' });
  assert.equal(secondTrackStops, 1);
  const failures = [['NotAllowedError', 'not-allowed'], ['NotFoundError', 'no-microphone'], ['OtherError', 'failed']];
  for (const [name, reason] of failures) {
    const failed = createRecorder({
      mediaDevices: { getUserMedia: async () => { throw Object.assign(Error(), { name }); } },
      MediaRecorder, URL, Blob
    });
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
  const api = createRecorder({
    mediaDevices: { getUserMedia: async () => ({ getTracks: () => [{ stop() { stopped++; } }] }) },
    MediaRecorder: BrokenRecorder, URL, Blob
  });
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


test('timeout reports after the twenty second cap without creating a retry instance', async () => {
  const time = clock();
  const instances = [];
  class Recognition {
    constructor() { instances.push(this); }
    start() {}
    abort() { this.onerror?.({ error: 'aborted' }); }
  }
  const handle = createRecognizer({ Recognition, ...time }).listen();
  instances[0].onstart();
  time.run(20000);
  assert.deepEqual(await handle.result, { ok: false, reason: 'timeout' });
  assert.equal(instances.length, 1);
});


test('early recognition end retries once with a fresh instance after 300ms', async () => {
  const time = clock();
  const instances = [];
  class Recognition { constructor() { instances.push(this); } start() {} abort() {} }
  const handle = createRecognizer({ Recognition, ...time }).listen();
  instances[0].onstart();
  instances[0].onend();
  assert.equal(instances.length, 1);
  time.run(300);
  assert.equal(instances.length, 2);
  instances[1].onstart();
  instances[1].onerror({ error: 'not-allowed' });
  assert.deepEqual(await handle.result, { ok: false, reason: 'not-allowed' });
});

function stoppableRecognizer() {
  const time = advancingClock();
  const instances = [];
  class Recognition {
    constructor() { instances.push(this); }
    start() {}
    stop() {}
    abort() {}
  }
  const recognizer = createRecognizer({ Recognition, ...time });
  return { time, instances, recognizer };
}

async function hearOnce({ time, instances, recognizer }) {
  const first = recognizer.listen();
  instances[0].onstart();
  const row = [{ transcript: 'hello' }];
  row.isFinal = true;
  instances[0].onresult({ results: [row] });
  assert.equal((await first.result).ok, true);
  instances[0].onend();
  time.advance(3000);
}

for (const error of ['aborted', 'no-speech']) {
  test(`stopping a later silent session reports no-result when Safari sends ${error}`, async () => {
    const app = stoppableRecognizer();
    await hearOnce(app);
    const second = app.recognizer.listen();
    app.instances.at(-1).onstart();
    app.time.advance(3000);
    second.stop();
    app.instances.at(-1).onerror({ error });
    assert.deepEqual(await second.result, { ok: false, reason: 'no-result' });
  });
}

test('stopping a later session that never started reports no-result', async () => {
  const app = stoppableRecognizer();
  await hearOnce(app);
  const second = app.recognizer.listen();
  second.stop();
  app.instances.at(-1).onend();
  assert.deepEqual(await second.result, { ok: false, reason: 'no-result' });
});

test('stopping the first session late does not let the silence timer report no-result', async () => {
  const app = stoppableRecognizer();
  const first = app.recognizer.listen();
  app.instances[0].onstart();
  app.time.advance(5000);
  first.stop();
  app.time.advance(1000);
  app.time.advance(500);
  assert.deepEqual(await first.result, { ok: false, reason: 'no-speech' });
});
