import { recordSpeechEvent } from './diagnostics.js';

const REASONS = { 401: 'passcode-wrong', 429: 'busy' };

/**
 * Recognize speech by recording it and sending the clip to the app's server.
 * Used on iOS, where Safari hears only the first SpeechRecognition of a tab and
 * recording fails in that tab afterwards. Same interface as createRecognizer.
 */
export function createCloudRecognizer({ recorder, passcode,
  fetch: request = (...args) => globalThis.fetch(...args),
  setTimeout: later = globalThis.setTimeout, clearTimeout: clear = globalThis.clearTimeout,
  now = () => Date.now(), maxRecordingMs = 60000, requestTimeoutMs = 25000 }) {
  function listen({ onEvent = () => {} } = {}) {
    let phase = 'starting';
    let timer = null;
    let resolveResult;
    const network = new AbortController();
    const result = new Promise(resolve => { resolveResult = resolve; });
    const emit = (name, detail = {}) => { recordSpeechEvent(name, detail); onEvent(name, detail); };
    const settle = value => {
      if (phase === 'done') return;
      phase = 'done';
      clear(timer);
      resolveResult(value);
    };
    const send = async url => {
      phase = 'sending';
      clear(timer);
      const clip = url ? recorder.recording() : null;
      if (!clip) { settle({ ok: false, reason: 'no-data' }); return; }
      const sentAt = now();
      const fail = (reason, status) => {
        emit('transcribe failed', { reason, status, ms: now() - sentAt });
        settle({ ok: false, reason, url });
      };
      timer = later(() => { fail('offline', 0); network.abort(); }, requestTimeoutMs);
      emit('transcribe', { bytes: clip.size, mimeType: clip.type });
      let status = 0;
      try {
        const response = await request('/api/transcribe', { method: 'POST', body: clip, signal: network.signal,
          headers: { 'x-passcode': passcode.get(), 'content-type': clip.type || 'audio/mp4' } });
        status = response.status;
        if (phase === 'done') return;
        if (status === 401) passcode.clear();
        if (!response.ok) { fail(REASONS[status] || 'server', status); return; }
        const text = String((await response.json()).text || '').trim();
        if (phase === 'done') return;
        emit('transcribed', { characters: text.length, ms: now() - sentAt });
        settle(text ? { ok: true, transcript: text, url } : { ok: false, reason: 'no-speech', url });
      } catch {
        if (phase !== 'done') fail(status ? 'server' : 'offline', status);
      }
    };
    const finish = async () => {
      if (phase !== 'recording') return;
      phase = 'sending';
      clear(timer);
      emit('transcribing');
      const url = await recorder.stop();
      if (phase !== 'done') await send(url);
    };
    const abort = () => {
      if (phase === 'done') return;
      const capturing = phase === 'starting' || phase === 'recording';
      settle({ ok: false, reason: 'aborted' });
      network.abort();
      if (capturing) void recorder.stop();
    };
    const begin = async () => {
      recorder.setOnUnexpectedStop?.(url => {
        if (phase !== 'recording') return;
        emit('transcribing');
        void send(url);
      });
      const started = await recorder.start();
      if (phase === 'done') return;
      if (!started.ok) { 
        settle({ ok: false, reason: started.reason === 'not-allowed' ? 'recorder-not-allowed' : started.reason });
        return;
      }
      phase = 'recording';
      timer = later(finish, maxRecordingMs);
      emit('onstart');
    };
    emit('tap');
    if (passcode.get()) void begin();
    else settle({ ok: false, reason: 'passcode' });
    return {
      result,
      stop() {
        if (phase === 'recording') void finish();
        else abort();
      },
      abort
    };
  }
  return { supported: recorder.supported, manualStop: true, listen, isClosing: () => false };
}
