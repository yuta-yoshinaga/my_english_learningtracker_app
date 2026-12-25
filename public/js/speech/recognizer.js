/** Create a speech recognition adapter with injectable browser primitives. */
export function createRecognizer({ Recognition, setTimeout: later = globalThis.setTimeout, clearTimeout: clear = globalThis.clearTimeout }) {
  let closing = null;

  function clearClosing() {
    if (!closing) return;
    clear(closing.timer);
    try { closing.instance.abort(); } catch {}
    closing = null;
  }

  return {
    supported: typeof Recognition === 'function',
    listen({ onInterim = () => {} } = {}) {
      clearClosing();
      if (typeof Recognition !== 'function') return failed('unsupported');

      let instance;
      try { instance = new Recognition(); } catch { return failed('aborted'); }
      instance.lang = 'en-US';
      instance.continuous = false;
      instance.interimResults = true;
      instance.maxAlternatives = 1;

      let settled = false;
      let transcript = '';
      let activity = false;
      let stopRequested = false;
      let startupTimer = null;
      let listeningTimer = null;
      let stopTimer = null;
      let resolveResult;
      const result = new Promise(resolve => { resolveResult = resolve; });

      const cancel = timer => { if (timer !== null) clear(timer); };
      const detach = () => {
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
        cancel(startupTimer);
        cancel(listeningTimer);
        cancel(stopTimer);
        startupTimer = listeningTimer = stopTimer = null;
        detach();
        resolveResult(value);
      };
      const transcriptResult = () => transcript
        ? { ok: true, transcript }
        : { ok: false, reason: 'no-speech' };
      const settleTranscript = () => settle(transcriptResult());
      const armClosingCleanup = () => {
        if (closing?.instance === instance) clear(closing.timer);
        const timer = later(() => {
          if (closing?.instance !== instance) return;
          closing = null;
          try { instance.abort(); } catch {}
        }, 1000);
        closing = { instance, timer };
        instance.onend = () => {
          if (closing?.instance !== instance) return;
          clear(closing.timer);
          closing = null;
          instance.onend = null;
        };
      };
      const markActivity = () => {
        activity = true;
        if (startupTimer !== null) {
          cancel(startupTimer);
          startupTimer = null;
        }
        if (listeningTimer === null) {
          listeningTimer = later(() => {
            try { instance.abort(); } catch {}
            settle(transcript ? { ok: true, transcript } : { ok: false, reason: 'timeout' });
          }, 20000);
        }
      };

      instance.onstart = markActivity;
      instance.onaudiostart = markActivity;
      instance.onspeechstart = markActivity;
      instance.onresult = event => {
        if (settled) return;
        markActivity();
        const results = Array.from(event.results || []);
        transcript = results.map(row => row[0]?.transcript || '').join(' ').trim();
        onInterim(transcript);
        if (results.some(row => row.isFinal)) {
          try { instance.stop(); } catch {}
          settleTranscript();
          armClosingCleanup();
        }
      };
      instance.onerror = event => {
        if (settled) return;
        const reason = event.error || 'network';
        settle(transcript && reason !== 'not-allowed' && reason !== 'service-not-allowed'
          ? { ok: true, transcript } : { ok: false, reason });
      };
      instance.onend = () => {
        if (settled) {
          if (closing?.instance === instance) {
            clear(closing.timer);
            closing = null;
          }
          return;
        }
        settleTranscript();
      };

      startupTimer = later(() => {
        if (activity || settled) return;
        try { instance.abort(); } catch {}
        settle({ ok: false, reason: 'timeout' });
      }, 45000);

      try { instance.start(); } catch {
        try { instance.abort(); } catch {}
        settle({ ok: false, reason: 'aborted' });
      }

      return {
        result,
        stop() {
          if (settled || stopRequested) return;
          stopRequested = true;
          try { instance.stop(); } catch { settleTranscript(); return; }
          stopTimer = later(() => {
            try { instance.abort(); } catch {}
            settleTranscript();
          }, 1500);
        },
        abort() {
          if (settled) return;
          try { instance.abort(); } catch {}
          settle({ ok: false, reason: 'aborted' });
        },
      };
    },
  };
}

function failed(reason) {
  return { result: Promise.resolve({ ok: false, reason }), stop() {}, abort() {} };
}
