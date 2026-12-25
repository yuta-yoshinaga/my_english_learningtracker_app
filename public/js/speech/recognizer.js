import { recordSpeechEvent } from './diagnostics.js';

const RETRYABLE_TERMINAL_ERRORS = new Set(['no-speech', 'aborted']);
const NEVER_RETRY_ERRORS = new Set(['not-allowed', 'service-not-allowed', 'audio-capture']);

export function createRecognizer({
  Recognition,
  playCue = async () => false,
  cancelCue = () => {},
  setTimeout: later = globalThis.setTimeout,
  clearTimeout: clear = globalThis.clearTimeout,
  getStoredSuccess = () => {
    try {
      return globalThis.localStorage?.getItem('english-tracker-speech-ok') === '1';
    } catch {
      return false;
    }
  },
  setStoredSuccess = () => {
    try {
      globalThis.localStorage?.setItem('english-tracker-speech-ok', '1');
    } catch {}
  }
} = {}) {
  let closing = false;
  let closingInstance = null;
  let closingTimer = null;
  let needsCue = false;

  function clearClosing() {
    if (closingTimer !== null) {
      clear(closingTimer);
      closingTimer = null;
    }
    closing = false;
    closingInstance = null;
  }

  function listen({ onInterim = () => {}, onEvent = () => {} } = {}) {
    const delayedForClosing = closingTimer !== null;
    if (closingTimer !== null) {
      try {
        closingInstance?.abort();
      } catch {}
      clearClosing();
    }

    let settled = false;
    let cancelled = false;
    let transcript = '';
    let recoveryUsed = false;
    let active = null;
    let attempt = 0;
    const timers = new Set();
    let resolveResult;
    const result = new Promise(resolve => { resolveResult = resolve; });

    function emit(name, detail = {}) {
      recordSpeechEvent(name, detail);
      onEvent(name, detail);
    }

    function schedule(callback, ms) {
      let id;
      id = later(() => {
        timers.delete(id);
        callback();
      }, ms);
      timers.add(id);
      return id;
    }

    function clearTimer(id) {
      if (id !== null && timers.delete(id)) {
        clear(id);
      }
    }

    function clearTimers() {
      for (const id of timers) {
        clear(id);
      }
      timers.clear();
    }

    function detach(instance) {
      instance.onstart = null;
      instance.onaudiostart = null;
      instance.onspeechstart = null;
      instance.onresult = null;
      instance.onerror = null;
      instance.onend = null;
    }

    function settle(value) {
      if (settled) {
        return;
      }
      settled = true;
      clearTimers();
      if (active) {
        detach(active);
        active = null;
      }
      resolveResult(value);
    }

    function closeAttempt(instance) {
      if (active === instance) {
        active = null;
      }
      detach(instance);
    }

    function scheduleClosingCleanup(instance) {
      closing = true;
      closingInstance = instance;
      closingTimer = later(() => {
        clearClosing();
        try {
          instance.abort();
        } catch {}
      }, 1000);
      instance.onend = clearClosing;
    }

    function finishTranscript(instance) {
      closeAttempt(instance);
      scheduleClosingCleanup(instance);
      settle(transcript ? { ok: true, transcript } : { ok: false, reason: 'no-speech' });
    }

    function stopAttempt(instance) {
      try {
        instance.abort();
      } catch {}
      closeAttempt(instance);
    }

    async function recover(reason) {
      if (settled || cancelled) {
        return;
      }
      if (recoveryUsed) {
        settle({ ok: false, reason });
        return;
      }
      recoveryUsed = true;
      emit('retry', { reason, attempt: attempt + 1 });
      emit('cue start');
      let cueEnded = false;
      try {
        cueEnded = await playCue();
      } catch {}
      if (settled || cancelled) {
        return;
      }
      emit(cueEnded ? 'cue end' : 'cue failed');
      emit('wait', { ms: 200 });
      await new Promise(resolve => schedule(resolve, 200));
      if (settled || cancelled) {
        return;
      }
      emit('recovered', { attempt: attempt + 1 });
      startAttempt(true);
    }

    function timeoutAttempt(instance, reason) {
      if (settled || active !== instance) {
        return;
      }
      if (transcript) {
        stopAttempt(instance);
        settle({ ok: true, transcript });
        return;
      }
      emit('timeout', { reason });
      stopAttempt(instance);
      void recover(reason);
    }

    function startAttempt(recovered = false) {
      if (settled || cancelled) {
        return;
      }
      if (typeof Recognition !== 'function') {
        settle({ ok: false, reason: 'unsupported' });
        return;
      }
      attempt += 1;
      let instance;
      try {
        instance = new Recognition();
      } catch {
        settle({ ok: false, reason: 'aborted' });
        return;
      }
      active = instance;
      instance.lang = 'en-US';
      instance.continuous = false;
      instance.interimResults = true;
      instance.maxAlternatives = 1;
      let didStart = false;
      let sawResult = false;
      let speechExtended = false;
      let startedAt = 0;
      let startupTimer = null;
      let resultTimer = null;
      let totalTimer = null;

      function clearAttemptTimers() {
        clearTimer(startupTimer);
        clearTimer(resultTimer);
        clearTimer(totalTimer);
        startupTimer = null;
        resultTimer = null;
        totalTimer = null;
      }

      function markStarted(name) {
        if (settled || active !== instance) {
          return;
        }
        if (!didStart) {
          didStart = true;
          startedAt = Date.now();
          clearTimer(startupTimer);
          startupTimer = null;
          emit(name, { attempt });
          resultTimer = schedule(() => {
            clearAttemptTimers();
            timeoutAttempt(instance, 'no-result');
          }, recovered ? 10000 : 6000);
          totalTimer = schedule(() => {
            clearAttemptTimers();
            timeoutAttempt(instance, 'timeout');
          }, 20000);
          return;
        }
        emit(name, { attempt });
        if (name === 'onspeechstart' && !speechExtended) {
          speechExtended = true;
          clearTimer(resultTimer);
          resultTimer = schedule(() => {
            clearAttemptTimers();
            timeoutAttempt(instance, 'no-result');
          }, Math.max(0, 12000 - (Date.now() - startedAt)));
        }
      }

      instance.onstart = () => markStarted('onstart');
      instance.onaudiostart = () => markStarted('onaudiostart');
      instance.onspeechstart = () => {
        if (!didStart) {
          markStarted('onspeechstart');
          return;
        }
        markStarted('onspeechstart');
      };
      instance.onresult = event => {
        if (settled || active !== instance) {
          return;
        }
        if (!didStart) {
          markStarted('onstart');
        }
        sawResult = true;
        setStoredSuccess();
        if (recovered) {
          needsCue = true;
        }
        clearTimer(resultTimer);
        resultTimer = null;
        const rows = Array.from(event.results || []);
        const next = rows.map(row => row[0]?.transcript || '').join(' ').trim();
        if (next) {
          transcript = next;
        }
        emit('result', { characters: transcript.length, isFinal: rows.some(row => row.isFinal) });
        onInterim(transcript);
        if (rows.some(row => row.isFinal)) {
          try {
            instance.stop();
          } catch {}
          finishTranscript(instance);
        }
      };
      instance.onerror = event => {
        if (settled || active !== instance) {
          return;
        }
        const reason = event.error || 'network';
        emit('error', { code: reason });
        clearAttemptTimers();
        if (NEVER_RETRY_ERRORS.has(reason)) {
          stopAttempt(instance);
          settle({ ok: false, reason });
          return;
        }
        if (!transcript && !cancelled && (!didStart || RETRYABLE_TERMINAL_ERRORS.has(reason))) {
          stopAttempt(instance);
          void recover(reason);
          return;
        }
        closeAttempt(instance);
        settle(transcript ? { ok: true, transcript } : { ok: false, reason });
      };
      instance.onend = () => {
        if (settled || active !== instance) {
          return;
        }
        emit('end', { attempt });
        clearAttemptTimers();
        if (!transcript && !cancelled && didStart && !sawResult) {
          closeAttempt(instance);
          void recover('no-speech');
          return;
        }
        closeAttempt(instance);
        settle(transcript ? { ok: true, transcript } : { ok: false, reason: 'no-speech' });
      };

      const startupMs = getStoredSuccess() ? 3000 : 45000;
      startupTimer = schedule(() => {
        if (settled || didStart || active !== instance) {
          return;
        }
        clearAttemptTimers();
        emit('timeout', { reason: 'no-start' });
        stopAttempt(instance);
        void recover('no-start');
      }, startupMs);
      emit('start', { attempt, recovered });
      try {
        instance.start();
      } catch (error) {
        clearAttemptTimers();
        emit('error', { code: error?.name || 'start' });
        stopAttempt(instance);
        if (error?.name === 'InvalidStateError') {
          void recover('aborted');
          return;
        }
        settle({ ok: false, reason: 'aborted' });
      }
    }

    async function startFirstAttempt() {
      if (needsCue) {
        emit('cue start');
        let cueEnded = false;
        try {
          cueEnded = await playCue();
        } catch {}
        if (settled || cancelled) {
          return;
        }
        emit(cueEnded ? 'cue end' : 'cue failed');
        emit('wait', { ms: 200 });
        await new Promise(resolve => schedule(resolve, 200));
        if (settled || cancelled) {
          return;
        }
      }
      if (delayedForClosing) {
        emit('wait', { ms: 300 });
        await new Promise(resolve => schedule(resolve, 300));
        if (settled || cancelled) return;
      }
      startAttempt(false);
    }

    emit('tap');
    void startFirstAttempt();
    return {
      result,
      stop() {
        if (settled) {
          return;
        }
        cancelled = true;
        cancelCue();
        if (active) {
          try {
            active.stop();
          } catch {}
          schedule(() => {
            if (active) {
              try {
                active.abort();
              } catch {}
            }
            settle(transcript ? { ok: true, transcript } : { ok: false, reason: 'no-speech' });
          }, 1500);
          return;
        }
        settle({ ok: false, reason: 'aborted' });
      },
      abort() {
        if (settled) {
          return;
        }
        cancelled = true;
        cancelCue();
        if (active) {
          try {
            active.abort();
          } catch {}
          detach(active);
          active = null;
        }
        settle({ ok: false, reason: 'aborted' });
      }
    };
  }

  return {
    supported: typeof Recognition === 'function',
    listen,
    isClosing: () => closing
  };
}
