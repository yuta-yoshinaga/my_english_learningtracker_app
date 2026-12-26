import test from 'node:test';
import assert from 'node:assert/strict';
import { createRecorder } from '../public/js/speech/recorder.js';

function deferred() {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
}

function harness() {
  const requests = [];
  class FakeMediaRecorder {
    static isTypeSupported() { return false; }
    constructor(stream) { this.stream = stream; this.state = 'inactive'; }
    start() { this.state = 'recording'; }
    stop() { this.state = 'inactive'; this.onstop?.(); }
  }
  const recorder = createRecorder({
    mediaDevices: { getUserMedia: () => {
      const request = deferred();
      requests.push(request);
      return request.promise;
    } },
    MediaRecorder: FakeMediaRecorder,
    URL: { createObjectURL: () => 'blob:test', revokeObjectURL() {} }, Blob
  });
  const stream = () => {
    const track = { stopped: false, stop() { this.stopped = true; } };
    return { track, getTracks: () => [track] };
  };
  return { recorder, requests, stream };
}

for (const oldFirst of [true, false]) {
  const order = oldFirst ? 'old permission first' : 'new permission first';
  test(`stale microphone stream is released (${order})`, async () => {
    const app = harness();
    const firstStart = app.recorder.start();
    await app.recorder.stop();
    const secondStart = app.recorder.start();
    const oldStream = app.stream();
    const newStream = app.stream();
    if (oldFirst) {
      app.requests[0].resolve(oldStream);
      assert.equal((await firstStart).reason, 'aborted');
      app.requests[1].resolve(newStream);
    } else {
      app.requests[1].resolve(newStream);
      await secondStart;
      app.requests[0].resolve(oldStream);
      assert.equal((await firstStart).reason, 'aborted');
    }
    if (oldFirst) await secondStart;
    assert.equal(oldStream.track.stopped, true);
    assert.equal(newStream.track.stopped, false);
    await app.recorder.stop();
    assert.equal(newStream.track.stopped, true);
  });
}

test('recorder prefers mp4 and uses the chunk MIME type for the Blob', async () => {
  let recording;
  let blobType = '';
  const created = [];
  class FakeMediaRecorder {
    static isTypeSupported(type) { return type === 'audio/mp4' || type === 'audio/webm'; }
    constructor(stream, options) {
      this.stream = stream;
      this.options = options;
      this.mimeType = options?.mimeType || 'audio/webm';
      this.state = 'inactive';
      recording = this;
    }
    start() { this.state = 'recording'; }
    stop() { this.state = 'inactive'; }
  }
  class TrackingBlob extends Blob { constructor(parts, options) { super(parts, options); blobType = options.type; } }
  const recorder = createRecorder({
    mediaDevices: { getUserMedia: async () => ({ getTracks: () => [{ stop() {} }] }) },
    MediaRecorder: FakeMediaRecorder,
    URL: { createObjectURL: blob => { created.push(blob); return 'blob:chunk-type'; }, revokeObjectURL() {} },
    Blob: TrackingBlob
  });
  await recorder.start();
  assert.deepEqual(recording.options, { mimeType: 'audio/mp4' });
  const stopped = recorder.stop();
  recording.ondataavailable({ data: new Blob(['data'], { type: 'audio/webm' }) });
  recording.onstop();
  assert.equal(await stopped, 'blob:chunk-type');
  assert.equal(blobType, 'audio/webm');
  assert.equal(created.length, 1);
});


test('recorder fallback releases tracks and builds URL from chunks before late onstop', async () => {
  let active;
  let stopped = 0;
  class MediaRecorder {
    static isTypeSupported() { return false; }
    constructor() { active = this; this.state = 'inactive'; }
    start(timeslice) { this.timeslice = timeslice; this.state = 'recording'; }
    requestData() { this.ondataavailable?.({ data: new Blob(['early']) }); }
    stop() { this.state = 'inactive'; }
  }
  const api = createRecorder({ mediaDevices: { getUserMedia: async () => ({
    getTracks: () => [{ stop() { stopped++; } }]
  }) }, MediaRecorder, URL: { createObjectURL: () => 'blob:early', revokeObjectURL() {} }, Blob });
  assert.deepEqual(await api.start(), { ok: true });
  assert.equal(active.timeslice, 250);
  const result = api.stop();
  await new Promise(resolve => setTimeout(resolve, 1550));
  assert.equal(await result, 'blob:early');
  assert.equal(stopped, 1);
  active.onstop?.();
  assert.equal(stopped, 1);
});

test('recorder returns null for zero chunks and dispose releases a recording', async () => {
  let active;
  let stopped = 0;
  class MediaRecorder {
    static isTypeSupported() { return false; }
    constructor() { active = this; this.state = 'inactive'; }
    start() { this.state = 'recording'; }
    requestData() {}
    stop() { this.state = 'inactive'; }
  }
  const api = createRecorder({ mediaDevices: { getUserMedia: async () => ({
    getTracks: () => [{ stop() { stopped++; } }]
  }) }, MediaRecorder, URL: { createObjectURL: () => 'blob:x', revokeObjectURL() {} }, Blob });
  await api.start();
  const result = api.stop();
  active.onstop?.();
  assert.equal(await result, null);
  await api.start();
  api.dispose();
  await new Promise(resolve => setTimeout(resolve, 1550));
  assert.equal(stopped, 2);
});


test('recorder error releases tracks and reports zero chunks without touching audio session', async () => {
  let active;
  let stopped = 0;
  const audioSession = { type: 'play-and-record' };
  class MediaRecorder {
    static isTypeSupported() { return false; }
    constructor() { active = this; this.state = 'inactive'; }
    start() { this.state = 'recording'; }
    requestData() {}
    stop() { this.state = 'inactive'; }
  }
  const api = createRecorder({ mediaDevices: { getUserMedia: async () => ({
    getTracks: () => [{ stop() { stopped++; } }]
  }) }, MediaRecorder, URL: { createObjectURL: () => 'blob:x', revokeObjectURL() {} }, Blob });
  await api.start();
  assert.equal(api.isBusy(), true);
  const result = api.stop();
  active.onerror({ error: { name: 'AbortError' } });
  assert.equal(await result, null);
  assert.equal(api.isBusy(), false);
  assert.equal(stopped, 1);
  assert.equal(audioSession.type, 'play-and-record');
});

test('unexpected recorder stop releases the recording and reports its result', async () => {
  let active;
  let trackStopped = false;
  let received;
  class MediaRecorder {
    static isTypeSupported() { return false; }
    constructor() { active = this; this.state = 'inactive'; }
    start() { this.state = 'recording'; }
    stop() {}
  }
  const api = createRecorder({
    mediaDevices: { getUserMedia: async () => ({ getTracks: () => [{ stop() { trackStopped = true; } }] }) },
    MediaRecorder,
    URL: { createObjectURL: () => 'blob:unexpected', revokeObjectURL() {} },
    Blob
  });
  api.setOnUnexpectedStop(url => { received = url; });
  await api.start();
  active.ondataavailable({ data: new Blob(['audio']) });
  active.onstop();
  assert.equal(received, 'blob:unexpected');
  assert.equal(trackStopped, true);
  assert.equal(api.isBusy(), false);
});

test('dispose during previous release wait prevents a new microphone stream from staying live', async () => {
  const app = harness();
  const first = app.recorder.start();
  const stream = app.stream();
  app.requests[0].resolve(stream);
  await first;
  const stopping = app.recorder.stop();
  const pending = app.recorder.start();
  app.recorder.dispose();
  const lateStream = app.stream();
  app.requests[1].resolve(lateStream);
  await stopping;
  assert.equal((await pending).reason, 'aborted');
  assert.equal(stream.track.stopped, true);
  assert.equal(lateStream.track.stopped, true);
});

test('stop during previous release wait cancels the pending start without asking for the microphone', async () => {
  const app = harness();
  const first = app.recorder.start();
  app.requests[0].resolve(app.stream());
  await first;
  const pending = app.recorder.start();
  const stopping = app.recorder.stop();
  assert.equal((await pending).reason, 'aborted');
  await stopping;
  assert.equal(app.requests.length, 1);
  assert.equal(app.recorder.isBusy(), false);
});

test('the previous take stays playable when the next one is cancelled', async () => {
  const revoked = [];
  let made = 0;
  class Fake {
    constructor() { this.mimeType = 'audio/mp4'; }
    start() {}
    stop() { this.ondataavailable?.({ data: new Blob(['x']) }); this.onstop?.(); }
  }
  let grant = () => Promise.resolve({ getTracks: () => [{ stop() {} }] });
  const recorder = createRecorder({ mediaDevices: { getUserMedia: () => grant() }, MediaRecorder: Fake, Blob,
    URL: { createObjectURL: () => `blob:${++made}`, revokeObjectURL: url => revoked.push(url) } });
  await recorder.start();
  assert.equal(await recorder.stop(), 'blob:1');
  grant = () => Promise.reject(Object.assign(new Error('no'), { name: 'NotAllowedError' }));
  assert.equal((await recorder.start()).ok, false);
  assert.deepEqual(revoked, []);
  assert.equal(recorder.recording(), null);
  grant = () => Promise.resolve({ getTracks: () => [{ stop() {} }] });
  await recorder.start();
  assert.equal(await recorder.stop(), 'blob:2');
  assert.deepEqual(revoked, ['blob:1']);
});
