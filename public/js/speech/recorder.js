import { recordSpeechEvent } from './diagnostics.js';

/** Create a microphone recorder adapter that resolves stop after media flush. */
export function createRecorder({ mediaDevices, MediaRecorder, URL, Blob }) {
  let recorder = null;
  let stream = null;
  let chunks = [];
  let objectUrl = null;
  let generation = 0;
  let pending = false;
  let stopPromise = null;
  let disposed = false;
  const supported = Boolean(mediaDevices?.getUserMedia && typeof MediaRecorder === 'function' && URL && Blob);
  const stopTracks = target => {
    target?.getTracks?.().forEach(track => track.stop());
  };
  const revokeUrl = () => {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
      objectUrl = null;
    }
  };
  const start = async () => {
    if (!supported || disposed) {
      return { ok: false, reason: disposed ? 'aborted' : 'failed' };
    }
    generation += 1;
    const request = generation;
    revokeUrl();
    chunks = [];
    if (recorder && recorder.state !== 'inactive') {
      await stop();
      if (disposed || request !== generation) {
        return { ok: false, reason: 'aborted' };
      }
    }
    pending = true;
    let acquired;
    try {
      acquired = await mediaDevices.getUserMedia({ audio: true });
    } catch (error) {
      if (request === generation) {
        pending = false;
      }
      if (request !== generation || disposed) {
        return { ok: false, reason: 'aborted' };
      }
      if (error?.name === 'NotAllowedError') {
        return { ok: false, reason: 'not-allowed' };
      }
      if (error?.name === 'NotFoundError') {
        return { ok: false, reason: 'no-microphone' };
      }
      return { ok: false, reason: 'failed' };
    }
    if (request !== generation || disposed) {
      stopTracks(acquired);
      return { ok: false, reason: 'aborted' };
    }
    stream = acquired;
    try {
      const recordingStream = acquired;
      const recordingChunks = [];
      const mimeType = ['audio/mp4'].find(type => MediaRecorder.isTypeSupported?.(type));
      const recording = mimeType ? new MediaRecorder(recordingStream, { mimeType }) : new MediaRecorder(recordingStream);
      recorder = recording;
      stream = recordingStream;
      chunks = recordingChunks;
      recording.ondataavailable = event => {
        if (event.data?.size) {
          recordingChunks.push(event.data);
        }
      };
      recording.onstop = () => {
        stopTracks(recordingStream);
        if (recorder === recording) stream = null;
        let recordingUrl = null;
        if (recordingChunks.length && !disposed) {
          const actualType = recordingChunks.find(chunk => chunk.type)?.type || recording.mimeType || '';
          recordingUrl = URL.createObjectURL(new Blob(recordingChunks, { type: actualType }));
          recordSpeechEvent('recorder stop', { chunks: recordingChunks.length, bytes: recordingChunks.reduce((sum, chunk) => sum + chunk.size, 0), mimeType: actualType });
          if (recorder === recording) objectUrl = recordingUrl;
        }
        if (recorder !== recording) return;
        const resolveStop = stopPromise;
        stopPromise = null;
        if (resolveStop) {
          resolveStop(recordingUrl);
        }
      };
      recording.start();
      recordSpeechEvent('recorder start', { mimeType: recording.mimeType || '' });
      pending = false;
      return { ok: true };
    } catch {
      stopTracks(stream);
      stream = null;
      recorder = null;
      pending = false;
      return { ok: false, reason: 'failed' };
    }
  };
  const stop = () => {
    if (pending) {
      generation += 1;
      pending = false;
      if (stream) stopTracks(stream);
      stream = null;
      return Promise.resolve(null);
    }
    if (!recorder || recorder.state === 'inactive') {
      return Promise.resolve(objectUrl);
    }
    if (stopPromise) {
      return new Promise(resolve => {
        const previous = stopPromise;
        stopPromise = url => { previous(url); resolve(url); };
      });
    }
    const promise = new Promise(resolve => { stopPromise = resolve; });
    try {
      recorder.stop();
    } catch {
      stopPromise = null;
      stopTracks(stream);
      stream = null;
      return Promise.resolve(null);
    }
    return promise;
  };
  const dispose = () => {
    disposed = true;
    if (pending) void stop();
    if (recorder && recorder.state !== 'inactive') {
      void stop();
    }
    revokeUrl();
  };
  return { supported, start, stop, dispose };
}
