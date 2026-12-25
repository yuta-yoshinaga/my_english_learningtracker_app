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
    mediaDevices: { getUserMedia: () => { const request = deferred(); requests.push(request); return request.promise; } },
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
  test(`stale microphone stream is released (${oldFirst ? 'old permission first' : 'new permission first'})`, async () => {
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
    constructor(stream, options) { this.stream = stream; this.options = options; this.mimeType = options?.mimeType || 'audio/webm'; this.state = 'inactive'; recording = this; }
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
