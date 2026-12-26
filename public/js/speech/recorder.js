import { recordSpeechEvent } from './diagnostics.js';

/** Create a microphone recorder adapter that releases capture after flushing data. */
export function createRecorder({
  mediaDevices,
  MediaRecorder,
  URL,
  Blob
}) {
  let recorder = null;
  let stream = null;
  let chunks = [];
  let objectUrl = null;
  let clip = null;
  let generation = 0;
  let pending = false;
  let disposed = false;
  let releasePromise = null;
  let captureBusy = false;
  let unexpectedStop = () => {};
  const releasedRecorders = new WeakSet();
  const supported = Boolean(mediaDevices?.getUserMedia && typeof MediaRecorder === 'function' && URL && Blob);
  const stopTracks = target => {
    target?.getTracks?.().forEach(track => {
      try { track.stop(); } catch {}
    });
  };
  const revokeUrl = () => {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
      objectUrl = null;
    }
  };
  const release = (recording, target, reason = '') => {
    if (releasedRecorders.has(recording)) return objectUrl;
    releasedRecorders.add(recording);
    if (reason === 'fallback') recordSpeechEvent('recorder fallback', {});
    stopTracks(target);
    if (stream === target) stream = null;
    const bytes = chunks.reduce((sum, chunk) => sum + chunk.size, 0);
    const actualType = chunks.find(chunk => chunk.type)?.type || recording.mimeType || '';
    clip = chunks.length && !disposed ? new Blob(chunks, { type: actualType }) : null;
    const url = clip ? URL.createObjectURL(clip) : null;
    // The previous take stays playable until a new one exists.
    if (url) { if (objectUrl) URL.revokeObjectURL(objectUrl); objectUrl = url; }
    recordSpeechEvent('tracks released', {});
    recordSpeechEvent('recorder result', { chunks: chunks.length, bytes, mimeType: actualType });
    captureBusy = false;
    return url;
  };
  const start = async () => {
    if (!supported || disposed) return { ok: false, reason: disposed ? 'aborted' : 'failed' };
    const request = ++generation;
    if (captureBusy) await stop(false);
    if (request !== generation || disposed) return { ok: false, reason: 'aborted' };
    const priorRelease = releasePromise;
    if (priorRelease) await priorRelease;
    if (request !== generation || disposed) return { ok: false, reason: 'aborted' };
    clip = null;
    chunks = [];
    pending = true;
    recordSpeechEvent('mic request', {});
    let acquired;
    try {
      acquired = await mediaDevices.getUserMedia({ audio: true });
    } catch (error) {
      if (request === generation) pending = false;
      if (request !== generation || disposed) return { ok: false, reason: 'aborted' };
      if (error?.name === 'NotAllowedError') return { ok: false, reason: 'not-allowed' };
      if (error?.name === 'NotFoundError') return { ok: false, reason: 'no-microphone' };
      return { ok: false, reason: 'failed' };
    }
    if (request !== generation || disposed) {
      stopTracks(acquired);
      return { ok: false, reason: 'aborted' };
    }
    stream = acquired;
    const track = acquired.getTracks?.()[0];
    recordSpeechEvent('mic granted', { readyState: track?.readyState || '', muted: Boolean(track?.muted) });
    try {
      const mimeType = ['audio/mp4'].find(type => MediaRecorder.isTypeSupported?.(type));
      const recording = mimeType ? new MediaRecorder(acquired, { mimeType }) : new MediaRecorder(acquired);
      recorder = recording;
      chunks = [];
      let stopping = false;
      captureBusy = true;
      const complete = () => {
        return release(recording, acquired);
      };
      recording.ondataavailable = event => {
        if (event.data?.size) {
          chunks.push(event.data);
          if (chunks.length <= 3) recordSpeechEvent('chunk', { size: event.data.size });
        }
      };
      recording.onstop = () => {
        recordSpeechEvent('recorder onstop', {});
        const url = complete();
        if (!stopping) unexpectedStop(url);
      };
      recording.onerror = event => {
        recordSpeechEvent('recorder error', { name: event?.error?.name || event?.name || 'unknown' });
        if (!stopping) {
          stopping = true;
          void stop().then(url => unexpectedStop(url));
        }
      };
      recording.start(250);
      recordSpeechEvent('recorder start', { mimeType: recording.mimeType || '' });
      pending = false;
      return { ok: true };
    } catch {
      stopTracks(acquired);
      recordSpeechEvent('tracks released', {});
      stream = null;
      recorder = null;
      captureBusy = false;
      pending = false;
      return { ok: false, reason: 'failed' };
    }
  };
  const stop = (invalidate = true) => {
    if (invalidate) generation += 1;
    if (pending) {
      pending = false;
      if (stream) stopTracks(stream);
      stream = null;
      return Promise.resolve(null);
    }
    const recording = recorder;
    if (!recording || (!captureBusy && !pending)) return releasePromise || Promise.resolve(objectUrl);
    if (releasePromise) return releasePromise;
    try { recording.__englishTrackerStopping = true; } catch {}
    let resolveStop;
    const stopped = new Promise(resolve => { resolveStop = resolve; });
    releasePromise = stopped;
    let finished = false;
    const finish = reason => {
      if (finished) return;
      finished = true;
      const url = release(recording, stream, reason);
      resolveStop(url);
      if (releasePromise === stopped) releasePromise = null;
    };
    recording.onstop = () => {
      if (finished) return;
      recordSpeechEvent('recorder onstop', {});
      finish('stop');
    };
    recording.onerror = event => {
      if (finished) return;
      recordSpeechEvent('recorder error', { name: event?.error?.name || event?.name || 'unknown' });
      finish('error');
    };
    recordSpeechEvent('recorder stop requested', {});
    try { if (typeof recording.requestData === 'function') recording.requestData(); } catch {}
    try { recording.stop(); } catch { finish('error'); }
    setTimeout(() => finish('fallback'), 1500);
    return stopped;
  };
  const dispose = () => {
    disposed = true;
    if (pending || captureBusy) void stop();
    else if (stream) { stopTracks(stream); stream = null; }
    revokeUrl();
  };
  return { supported, start, stop, dispose, recording: () => clip, isBusy: () => pending || captureBusy || Boolean(releasePromise),
    setOnUnexpectedStop(callback) { unexpectedStop = typeof callback === 'function' ? callback : () => {}; } };
}
