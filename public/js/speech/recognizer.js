/** Create a speech recognition adapter with injectable browser primitives. */
export function createRecognizer({ Recognition, setTimeout: later = globalThis.setTimeout, clearTimeout: clear = globalThis.clearTimeout }) {
  return {
    supported: typeof Recognition === 'function',
    listen({ onInterim = () => {} } = {}) {
      if (typeof Recognition !== 'function') {
        return failed('unsupported');
      }
      let instance;
      try {
        instance = new Recognition();
      } catch {
        return failed('aborted');
      }
      instance.lang = 'en-US';
      instance.continuous = false;
      instance.interimResults = true;
      instance.maxAlternatives = 1;
      let settled = false;
      let transcript = '';
      let activity = false;
      let stopRequested = false;
      let resolveResult;
      const timers = new Set();
      const result = new Promise(resolve => { resolveResult = resolve; });
      const clearTimers = () => {
        for (const timer of timers) {
          clear(timer);
        }
        timers.clear();
      };
      const detach = () => {
        instance.onstart = null;
        instance.onaudiostart = null;
        instance.onspeechstart = null;
        instance.onresult = null;
        instance.onerror = null;
        instance.onend = null;
      };
      const finish = value => {
        if (settled) {
          return;
        }
        settled = true;
        clearTimers();
        detach();
        try { instance.stop(); } catch {
          try { instance.abort(); } catch {}
        }
        resolveResult(value);
      };
      const finishTranscript = () => {
        if (transcript) {
          finish({ ok: true, transcript });
        } else {
          finish({ ok: false, reason: 'no-speech' });
        }
      };
      const arm = (callback, milliseconds) => {
        const timer = later(() => {
          timers.delete(timer);
          callback();
        }, milliseconds);
        timers.add(timer);
      };
      const markActivity = () => { activity = true; };
      instance.onstart = markActivity;
      instance.onaudiostart = markActivity;
      instance.onspeechstart = markActivity;
      instance.onresult = event => {
        markActivity();
        const results = Array.from(event.results || []);
        transcript = results.map(row => row[0]?.transcript || '').join(' ').trim();
        onInterim(transcript);
        if (results.some(row => row.isFinal)) {
          finishTranscript();
        }
      };
      instance.onerror = event => {
        const reason = event.error || 'network';
        if (transcript && reason !== 'not-allowed' && reason !== 'service-not-allowed') {
          finish({ ok: true, transcript });
          return;
        }
        finish({ ok: false, reason });
      };
      instance.onend = finishTranscript;
      arm(() => {
        if (!activity) {
          try { instance.abort(); } catch {}
          finish({ ok: false, reason: 'timeout' });
        }
      }, 6000);
      arm(() => {
        if (!settled) {
          try { instance.abort(); } catch {}
          if (transcript) {
            finish({ ok: true, transcript });
          } else {
            finish({ ok: false, reason: 'timeout' });
          }
        }
      }, 20000);
      try {
        instance.start();
      } catch {
        try { instance.abort(); } catch {}
        finish({ ok: false, reason: 'aborted' });
      }
      return {
        result,
        stop() {
          if (settled || stopRequested) {
            return;
          }
          stopRequested = true;
          try { instance.stop(); } catch { finishTranscript(); return; }
          arm(finishTranscript, 1500);
        },
        abort() {
          if (settled) {
            return;
          }
          try { instance.abort(); } catch {}
          finish({ ok: false, reason: 'aborted' });
        },
      };
    },
  };
}

function failed(reason) {
  return {
    result: Promise.resolve({ ok: false, reason }),
    stop() {},
    abort() {},
  };
}
