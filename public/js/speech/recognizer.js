import { recordSpeechEvent } from './diagnostics.js';

/** Recognition attempts are fresh instances; one tap can spend one automatic retry. */
export function createRecognizer({ Recognition, setTimeout: later = globalThis.setTimeout,
  clearTimeout: clear = globalThis.clearTimeout, getStoredSuccess = () => {
    try { return globalThis.localStorage?.getItem('english-tracker-speech-ok') === '1'; } catch { return false; }
  }, setStoredSuccess = () => {
    try { globalThis.localStorage?.setItem('english-tracker-speech-ok', '1'); } catch {}
  } } = {}) {
  let closing = false;
  let active = null;
  let closingTimer = null;
  let closingInstance = null;

  function listen({ onInterim = () => {}, onEvent = () => {} } = {}) {
    if (closingTimer !== null) { clear(closingTimer); closingTimer = null; try { closingInstance?.abort(); } catch {} closingInstance = null; closing = false; }
    let settled = false, transcript = '', retries = 0, attempt = 0, stopRequested = false, totalLimitScheduled = false;
    let timers = new Set(), resolveResult, stopTimer = null;
    const result = new Promise(resolve => { resolveResult = resolve; });
    const emit = (name, detail = {}) => { recordSpeechEvent(name, detail); onEvent(name, detail); };
    const laterTracked = (fn, ms) => {
      const id = later(() => { timers.delete(id); fn(); }, ms);
      timers.add(id); return id;
    };
    const clearTimer = id => { if (id !== null && timers.delete(id)) clear(id); };
    const clearTimers = () => { for (const id of timers) clear(id); timers.clear(); };
    const settle = value => { if (settled) return; settled = true; clearTimers(); stopTimer = null;
      if (active) active.onstart = active.onaudiostart = active.onspeechstart = active.onresult = active.onerror = active.onend = null;
      active = null; resolveResult(value); };
    const retry = (reason, delay = 300) => {
      if (settled || stopRequested || retries >= 1) { settle(transcript ? { ok: true, transcript } : { ok: false, reason }); return; }
      retries++; emit('retry', { reason, attempt: attempt + 1 });
      laterTracked(() => startAttempt(), delay);
    };
    const startAttempt = () => {
      if (settled) return;
      attempt++;
      if (typeof Recognition !== 'function') { settle({ ok: false, reason: 'unsupported' }); return; }
      let instance;
      try { instance = new Recognition(); } catch { settle({ ok: false, reason: 'aborted' }); return; }
      active = instance;
      instance.lang = 'en-US'; instance.continuous = false; instance.interimResults = true; instance.maxAlternatives = 1;
      let didStart = false, sawResult = false, startedAt = 0;
      let startupTimer = null, resultTimer = null;
      const detach = () => { instance.onstart = instance.onaudiostart = instance.onspeechstart = instance.onresult = instance.onerror = instance.onend = null; };
      const endClose = () => { if (active === instance) active = null; closing = false; };
      const markStarted = name => {
        if (name === 'onstart') setStoredSuccess();
        if (!didStart) {
          didStart = true; startedAt = Date.now(); emit(name);
          clearTimer(startupTimer); startupTimer = null;
          if (!totalLimitScheduled) { totalLimitScheduled = true; laterTracked(() => { if (settled) return; try { instance.abort(); } catch {} settle(transcript ? { ok: true, transcript } : { ok: false, reason: 'timeout' }); }, 20000); }
          resultTimer = laterTracked(() => { if (settled || active !== instance || sawResult) return; emit('timeout', { reason: 'no-result' }); try { instance.abort(); } catch {} settle({ ok: false, reason: 'no-result' }); }, 10000);
        } else emit(name);
      };
      instance.onstart = () => markStarted('onstart');
      instance.onaudiostart = () => markStarted('onaudiostart');
      instance.onspeechstart = () => markStarted('onspeechstart');
      instance.onresult = event => {
        if (settled) return;
        if (!didStart) { didStart = true; startedAt = Date.now(); clearTimer(startupTimer); startupTimer = null;
          if (!totalLimitScheduled) { totalLimitScheduled = true; laterTracked(() => { if (settled) return; try { instance.abort(); } catch {} settle(transcript ? { ok: true, transcript } : { ok: false, reason: 'timeout' }); }, 20000); } }
        sawResult = true; clearTimer(resultTimer); resultTimer = null;
        const rows = Array.from(event.results || []);
        const next = rows.map(row => row[0]?.transcript || '').join(' ').trim();
        if (next) transcript = next;
        emit('result', { characters: transcript.length, isFinal: rows.some(row => row.isFinal) });
        onInterim(transcript);
        if (rows.some(row => row.isFinal)) { try { instance.stop(); } catch {} closing = true; settle(transcript ? { ok: true, transcript } : { ok: false, reason: 'no-speech' });
          closing = true; closingInstance = instance;
          closingTimer = later(() => { closingTimer = null; closing = false; closingInstance = null; try { instance.abort(); } catch {} }, 1000);
          instance.onend = () => { if (closingTimer !== null) clear(closingTimer); closingTimer = null; closing = false; closingInstance = null; };
        }
      };
      instance.onerror = event => {
        if (settled) return;
        const reason = event.error || 'network'; emit('error', { code: reason });
        clearTimer(startupTimer); clearTimer(resultTimer);
        if (!transcript && !stopRequested && (!didStart || ((reason === 'no-speech' || reason === 'aborted') && didStart && Date.now() - startedAt < 1500))) {
          detach(); retry(reason); return;
        }
        settle(transcript && reason !== 'not-allowed' && reason !== 'service-not-allowed' ? { ok: true, transcript } : { ok: false, reason });
      };
      instance.onend = () => {
        emit('end'); clearTimer(startupTimer); clearTimer(resultTimer);
        if (settled) { endClose(); return; }
        if (!transcript && !stopRequested && didStart && Date.now() - startedAt < 1500) { detach(); retry('no-speech'); return; }
        settle(transcript ? { ok: true, transcript } : { ok: false, reason: 'no-speech' });
      };
      const startupMs = getStoredSuccess() ? 3000 : 45000;
      startupTimer = laterTracked(() => {
        if (settled || didStart || active !== instance) return;
        emit('timeout', { reason: 'no-start' }); try { instance.abort(); } catch {} detach();
        if (retries === 0) retry('no-start'); else settle({ ok: false, reason: 'no-start' });
      }, startupMs);
      emit('start', { attempt });
      try { instance.start(); } catch (error) {
        clearTimer(startupTimer); detach(); emit('error', { code: error?.name || 'start' });
        if (error?.name === 'InvalidStateError' && retries === 0) retry('aborted'); else settle({ ok: false, reason: 'aborted' });
      }
    };
    emit('tap'); startAttempt();
    return { result, stop() { if (settled || stopRequested) return; stopRequested = true; try { active?.stop(); stopTimer = laterTracked(() => { try { active?.abort(); } catch {} settle(transcript ? { ok: true, transcript } : { ok: false, reason: 'no-speech' }); }, 1500); } catch { settle(transcript ? { ok: true, transcript } : { ok: false, reason: 'no-speech' }); } },
      abort() { if (settled) return; try { active?.abort(); } catch {} settle({ ok: false, reason: 'aborted' }); } };
  }
  return { supported: typeof Recognition === 'function', listen, isClosing: () => closing };
}
