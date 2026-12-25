import { recordSpeechEvent } from './diagnostics.js';

/** Create a microphone recorder adapter that releases capture after flushing data. */
export function createRecorder({
  mediaDevices,
  MediaRecorder,
  URL,
  Blob,
  audioSession = globalThis.navigator?.audioSession
}) {
  let recorder = null;
  let stream = null;
  let chunks = [];
  let objectUrl = null;
  let generation = 0;
  let pending = false;
  let disposed = false;
  let releasePromise = null;
  let captureBusy = false;
  const supported = Boolean(mediaDevices?.getUserMedia && typeof MediaRecorder === 'function' && URL && Blob);
  const stopTracks = target => {
    target?.getTracks?.().forEach(track => {
      try { track.stop(); } catch {}
    });
  };
  const releaseAudioSession = () => {
    try { if (audioSession && 'type' in audioSession) audioSession.type = 'auto'; } catch {}
  };
  const revokeUrl = () => {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
      objectUrl = null;
    }
  };
  const start = async () => {
    if (!supported || disposed) return { ok: false, reason: disposed ? 'aborted' : 'failed' };
    if (captureBusy) await stop();
    const priorRelease = releasePromise;
    if (priorRelease) await priorRelease;
    const request = ++generation;
    revokeUrl();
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
      let released = false;
      captureBusy = true;
      const complete = () => {
        if (released) return;
        released = true;
        stopTracks(acquired);
        if (stream === acquired) stream = null;
        releaseAudioSession();
        const bytes = chunks.reduce((sum, chunk) => sum + chunk.size, 0);
        const actualType = chunks.find(chunk => chunk.type)?.type || recording.mimeType || '';
        let url = null;
        if (chunks.length && !disposed) {
          url = URL.createObjectURL(new Blob(chunks, { type: actualType }));
          objectUrl = url;
        }
        recordSpeechEvent('tracks released', {});
        recordSpeechEvent('recorder result', { chunks: chunks.length, bytes, mimeType: actualType });
        captureBusy = false;
      };
      recording.ondataavailable = event => {
        if (event.data?.size) {
          chunks.push(event.data);
          if (chunks.length <= 3) recordSpeechEvent('chunk', { size: event.data.size });
        }
      };
      recording.onstop = () => {
        if (released) return;
        recordSpeechEvent('recorder onstop', {});
        complete();
      };
      recording.onerror = event => {
        recordSpeechEvent('recorder error', { name: event?.error?.name || event?.name || 'unknown' });
        void stop();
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
      releaseAudioSession();
      return { ok: false, reason: 'failed' };
    }
  };
  const stop = () => {
    if (pending) {
      generation += 1;
      pending = false;
      if (stream) stopTracks(stream);
      stream = null;
      releaseAudioSession();
      return Promise.resolve(null);
    }
    const recording = recorder;
    if (!recording || (!captureBusy && !pending)) return releasePromise || Promise.resolve(objectUrl);
    if (releasePromise) return releasePromise;
    let resolveStop;
    let finished = false;
    const stopped = new Promise(resolve => { resolveStop = resolve; });
    releasePromise = stopped;
    const finish = reason => {
      if (finished) return;
      finished = true;
      if (reason === 'fallback') recordSpeechEvent('recorder fallback', {});
      stopTracks(stream);
      stream = null;
      releaseAudioSession();
      const bytes = chunks.reduce((sum, chunk) => sum + chunk.size, 0);
      const actualType = chunks.find(chunk => chunk.type)?.type || recording.mimeType || '';
      const url = chunks.length && !disposed ? URL.createObjectURL(new Blob(chunks, { type: actualType })) : null;
      if (url) objectUrl = url;
      recordSpeechEvent('tracks released', {});
      recordSpeechEvent('recorder result', { chunks: chunks.length, bytes, mimeType: actualType });
      captureBusy = false;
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
    else if (stream) { stopTracks(stream); stream = null; releaseAudioSession(); }
    revokeUrl();
  };
  return { supported, start, stop, dispose, isBusy: () => pending || captureBusy || Boolean(releasePromise) };
}
