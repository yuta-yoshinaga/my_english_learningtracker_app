import { recordSpeechEvent } from './diagnostics.js';

const NEVER_RETRY_ERRORS = new Set(['not-allowed', 'service-not-allowed', 'audio-capture']);

export function createRecognizer({
  Recognition,
  setTimeout: later = globalThis.setTimeout,
  clearTimeout: clear = globalThis.clearTimeout,
  now = () => Date.now(),
  getStoredSuccess = () => {
    try { return globalThis.localStorage?.getItem('english-tracker-speech-ok') === '1'; } catch { return false; }
  },
  setStoredSuccess = () => {
    try { globalThis.localStorage?.setItem('english-tracker-speech-ok', '1'); } catch {}
  },
  isBusy = () => false
} = {}) {
  let closing = false;
  let closingInstance = null;
  let closingTimer = null;
  let startedOnPage = 0;
  function clearClosing() {
    if (closingTimer !== null) clear(closingTimer);
    closingTimer = null;
    closing = false;
    closingInstance = null;
  }
  function listen({ onInterim = () => {}, onEvent = () => {} } = {}) {
    const delayedForClosing = closingTimer !== null;
    if (closingTimer !== null) {
      try { closingInstance?.abort(); } catch {}
      clearClosing();
    }
    let settled = false;
    let cancelled = false;
    let transcript = '';
    let retryUsed = false;
    let waitedForCapture = false;
    let captureWaitStarted = null;
    let active = null;
    let attempt = 0;
    let stopStartIndex = 0;
    let stopSpeechStarted = false;
    let stopHeardResult = false;
    const timers = new Set();
    let resolveResult;
    const result = new Promise(resolve => { resolveResult = resolve; });
    const emit = (name, detail = {}) => { recordSpeechEvent(name, detail); onEvent(name, detail); };
    const schedule = (callback, ms) => {
      let id;
      id = later(() => { timers.delete(id); callback(); }, ms);
      timers.add(id);
      return id;
    };
    const clearTimer = id => { if (id !== null && timers.delete(id)) clear(id); };
    const clearTimers = () => { for (const id of timers) clear(id); timers.clear(); };
    const detach = instance => {
      instance.onstart = null;
      instance.onaudiostart = null;
      instance.onspeechstart = null;
      instance.onresult = null;
      instance.onerror = null;
      instance.onend = null;
    };
    const settle = value => {
      if (settled) return;
      settled = true;
      clearTimers();
      if (active) detach(active);
      active = null;
      resolveResult(value);
    };
    // Safari hears only the first session of a page, so silence in a later one is likely deafness.
    const settleStopped = () => {
      const laterSession = stopStartIndex > 1 || (stopStartIndex === 0 && startedOnPage > 0);
      const deaf = laterSession && !stopSpeechStarted && !stopHeardResult;
      settle(transcript ? { ok: true, transcript } : { ok: false, reason: deaf ? 'no-result' : 'no-speech' });
    };
    const scheduleClosingCleanup = instance => {
      closing = true;
      closingInstance = instance;
      closingTimer = later(() => {
        clearClosing();
        try { instance.abort(); } catch {}
      }, 3000);
      instance.onend = clearClosing;
    };
    const finishTranscript = instance => {
      detach(instance);
      active = null;
      scheduleClosingCleanup(instance);
      settle(transcript ? { ok: true, transcript } : { ok: false, reason: 'no-speech' });
    };
    const retry = reason => {
      if (settled || cancelled) return;
      if (retryUsed) { settle({ ok: false, reason }); return; }
      retryUsed = true;
      emit('retry', { reason, attempt: attempt + 1 });
      emit('wait', { ms: 300 });
      schedule(() => startAttempt(), 300);
    };
    const startAttempt = () => {
      if (settled || cancelled) return;
      if (typeof Recognition !== 'function') { settle({ ok: false, reason: 'unsupported' }); return; }
      attempt += 1;
      let instance;
      try { instance = new Recognition(); } catch { settle({ ok: false, reason: 'aborted' }); return; }
      active = instance;
      instance.lang = 'en-US';
      instance.continuous = false;
      instance.interimResults = true;
      instance.maxAlternatives = 1;
      let didStart = false;
      let sawResult = false;
      let speechStarted = false;
      let startedAt = 0;
      let resultTimer = null;
      let totalTimer = null;
      let startupTimer = null;
      const clearAttemptTimers = () => {
        clearTimer(resultTimer);
        clearTimer(totalTimer);
        clearTimer(startupTimer);
        resultTimer = null;
        totalTimer = null;
        startupTimer = null;
      };
      const markStarted = name => {
        if (settled || active !== instance) return;
        if (!didStart) {
          didStart = true;
          startedOnPage += 1;
          stopStartIndex = startedOnPage;
          stopSpeechStarted = name === 'onspeechstart';
          stopHeardResult = false;
          startedAt = now();
          clearTimer(startupTimer);
          startupTimer = null;
          emit(name, { attempt });
          speechStarted = name === 'onspeechstart';
          totalTimer = schedule(() => {
            emit('timeout', { reason: 'timeout' });
            detach(instance);
            active = null;
            try { instance.abort(); } catch {}
            settle(transcript ? { ok: true, transcript } : { ok: false, reason: 'timeout' });
          }, 20000);
          resultTimer = schedule(() => {
            emit('timeout', { reason: 'no-result' });
            detach(instance);
            active = null;
            try { instance.abort(); } catch {}
            settle(transcript ? { ok: true, transcript } : { ok: false, reason: 'no-result' });
          }, name === 'onspeechstart' ? 12000 : 6000);
          return;
        }
        emit(name, { attempt });
        if (name === 'onspeechstart' && !speechStarted) {
          speechStarted = true;
          stopSpeechStarted = true;
          if (!sawResult && resultTimer !== null) {
            clearTimer(resultTimer);
            resultTimer = schedule(() => {
              emit('timeout', { reason: 'no-result' });
              detach(instance);
              active = null;
              try { instance.abort(); } catch {}
              settle(transcript ? { ok: true, transcript } : { ok: false, reason: 'no-result' });
            }, Math.max(0, 12000 - (now() - startedAt)));
          }
        }
      };
      instance.onstart = () => markStarted('onstart');
      instance.onaudiostart = () => markStarted('onaudiostart');
      instance.onspeechstart = () => markStarted('onspeechstart');
      instance.onresult = event => {
        if (settled || active !== instance) return;
        if (!didStart) markStarted('onstart');
        sawResult = true;
        stopHeardResult = true;
        setStoredSuccess();
        clearTimer(resultTimer);
        const rows = Array.from(event.results || []);
        transcript = rows.map(row => row[0]?.transcript || '').join(' ').trim() || transcript;
        emit('result', { characters: transcript.length, isFinal: rows.some(row => row.isFinal) });
        onInterim(transcript);
        if (!rows.some(row => row.isFinal)) {
          resultTimer = schedule(() => {
            emit('timeout', { reason: 'no-result' });
            detach(instance);
            active = null;
            try { instance.abort(); } catch {}
            settle(transcript ? { ok: true, transcript } : { ok: false, reason: 'no-result' });
          }, 4000);
        }
        if (rows.some(row => row.isFinal)) {
          finishTranscript(instance);
        }
      };
      instance.onerror = event => {
        if (settled || active !== instance) return;
        const reason = event.error || 'network';
        emit('error', { code: reason });
        clearAttemptTimers();
        detach(instance);
        active = null;
        try { instance.abort(); } catch {}
        if (NEVER_RETRY_ERRORS.has(reason)) { settle({ ok: false, reason }); return; }
        if (cancelled && (reason === 'aborted' || reason === 'no-speech')) { settleStopped(); return; }
        if (cancelled) { settle(transcript ? { ok: true, transcript } : { ok: false, reason }); return; }
        if (!didStart || (reason === 'aborted' && now() - startedAt <= 1500)) {
          retry(reason);
          return;
        }
        settle(transcript ? { ok: true, transcript } : { ok: false, reason });
      };
      instance.onend = () => {
        if (settled || active !== instance) return;
        emit('end', { attempt });
        clearAttemptTimers();
        if (cancelled) {
          settleStopped();
          return;
        }
        if (!didStart) { detach(instance); active = null; retry('no-start'); return; }
        if (!transcript && now() - startedAt <= 1500) {
          detach(instance);
          active = null;
          retry('aborted');
          return;
        }
        if (!transcript && !sawResult) { settle({ ok: false, reason: 'no-speech' }); return; }
        settle(transcript ? { ok: true, transcript } : { ok: false, reason: 'no-speech' });
      };
      const startupMs = getStoredSuccess() ? 3000 : 45000;
      startupTimer = schedule(() => {
        if (settled || didStart || active !== instance) return;
        emit('timeout', { reason: 'no-start' });
        detach(instance);
        active = null;
        try { instance.abort(); } catch {}
        retry('no-start');
      }, startupMs);
      emit('start', { attempt });
      try { instance.start(); }
      catch (error) {
        clearAttemptTimers();
        emit('error', { code: error?.name || 'start' });
        detach(instance);
        active = null;
        if (error?.name === 'InvalidStateError') retry('aborted');
        else settle({ ok: false, reason: 'aborted' });
      }
    };
    const begin = () => {
      if (settled || cancelled) return;
      const busy = Boolean(isBusy());
      if (busy && (captureWaitStarted === null || now() - captureWaitStarted < 3000)) {
        if (captureWaitStarted === null) captureWaitStarted = now();
        waitedForCapture = true;
        emit('wait', { ms: 300 });
        schedule(begin, 300);
        return;
      }
      if (waitedForCapture) {
        waitedForCapture = false;
        emit('wait', { ms: 300 });
        schedule(startAttempt, 300);
        return;
      }
      startAttempt();
    };
    emit('tap');
    if (delayedForClosing) { emit('wait', { ms: 300 }); schedule(begin, 300); }
    else begin();
    return {
      result,
      stop() {
        if (settled) return;
        cancelled = true;
        clearTimers();
        if (active) {
          try { active.stop(); } catch {}
          schedule(() => {
            if (settled) return;
            try { active?.abort(); } catch {}
            settleStopped();
          }, 1500);
        } else settle({ ok: false, reason: 'aborted' });
      },
      abort() {
        if (settled) return;
        cancelled = true;
        if (active) try { active.abort(); } catch {}
        settle({ ok: false, reason: 'aborted' });
      }
    };
  }
  return { supported: typeof Recognition === 'function', listen, isClosing: () => closing };
}
