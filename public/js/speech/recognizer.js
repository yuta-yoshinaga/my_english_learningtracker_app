export function createRecognizer({ Recognition, setTimeout: later, clearTimeout: clear }) {
  return { supported: typeof Recognition === 'function', listen({ onInterim = () => {} } = {}) {
    if (typeof Recognition !== 'function') return failed('unsupported');
    const instance = new Recognition(); instance.lang = 'en-US'; instance.continuous = false; instance.interimResults = true; instance.maxAlternatives = 1;
    let settled = false, transcript = '', stopped = false, timers = [];
    let resolve;
    const result = new Promise(done => { resolve = done; });
    const finish = (ok, value) => { if (settled) return; settled = true; timers.forEach(clear); resolve(ok ? { ok: true, transcript: value } : { ok: false, reason: value }); };
    const arm = (fn, ms) => { const id = later(fn, ms); timers.push(id); return id; };
    arm(() => { if (!transcript) { instance.abort?.(); finish(false, 'timeout'); } }, 6000);
    arm(() => { instance.abort?.(); finish(false, 'timeout'); }, 20000);
    instance.onresult = event => { if (settled) return; transcript = Array.from(event.results || [], row => row[0]?.transcript || '').join(' ').trim(); onInterim(transcript); if (Array.from(event.results || []).some(row => row.isFinal)) finish(true, transcript); };
    instance.onerror = event => finish(false, event.error || 'network');
    instance.onend = () => { if (!settled) finish(transcript ? true : false, transcript || 'no-speech'); };
    try { instance.start(); } catch { finish(false, 'aborted'); }
    return { result, stop() { if (settled || stopped) return; stopped = true; try { instance.stop(); } catch {} arm(() => finish(true, transcript), 1500); }, abort() { if (settled) return; try { instance.abort(); } catch {} finish(false, 'aborted'); } };
  } };
}
function failed(reason) { return { result: Promise.resolve({ ok: false, reason }), stop() {}, abort() {} }; }
