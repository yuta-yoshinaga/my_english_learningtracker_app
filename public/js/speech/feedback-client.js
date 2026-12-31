import { recordSpeechEvent } from './diagnostics.js';

export function createFeedbackClient({ passcode, fetch: request = (...args) => globalThis.fetch(...args),
  setTimeout: schedule = globalThis.setTimeout, clearTimeout: cancel = globalThis.clearTimeout, timeoutMs = 20000 }) {
  return { ask(question, answer) {
    if (!passcode?.get()) return { result: Promise.resolve({ ok: false, reason: 'passcode' }), abort() {} };
    const controller = new AbortController();
    let settled = false;
    let timedOut = false;
    let tries = 0;
    const startedAt = Date.now();
    let timer;
    let resolveResult;
    const result = new Promise(resolve => { resolveResult = resolve; });
    const finish = (value, code) => {
      if (settled) return;
      settled = true;
      cancel(timer);
      if (code) value.code = code;
      recordSpeechEvent('feedback', { result: code || (value.ok ? 'ok' : value.reason), tries, ms: Date.now() - startedAt });
      resolveResult(value);
    };
    timer = schedule(() => {
      timedOut = true;
      controller.abort();
      finish({ ok: false, reason: 'offline' }, 'timeout');
    }, timeoutMs);
    const send = async () => {
      while (tries < 2 && !settled) {
        tries += 1;
        let response;
        try {
          response = await request('/api/feedback', { method: 'POST', headers: {
            'content-type': 'application/json', 'x-passcode': passcode.get()
          }, body: JSON.stringify({ question, answer }), signal: controller.signal });
        } catch {
          if (settled) return;
          if (controller.signal.aborted) {
            if (!timedOut) finish({ ok: false, reason: 'aborted' });
            return;
          }
          if (tries < 2) continue;
          finish({ ok: false, reason: 'offline' }, 'network');
          return;
        }
        if (settled) return;
        if (response.status === 401) { passcode.clear(); finish({ ok: false, reason: 'passcode-wrong' }); return; }
        if (response.status === 429) { finish({ ok: false, reason: 'busy' }); return; }
        if (!response.ok) { finish({ ok: false, reason: 'server' }, `http-${response.status}`); return; }
        let feedback;
        try { feedback = await response.json(); } catch { finish({ ok: false, reason: 'server' }, 'reply'); return; }
        if (!feedback || typeof feedback.answered !== 'boolean' || !Array.isArray(feedback.mistakes)
          || feedback.mistakes.length > 3 || !feedback.mistakes.every(item => item && typeof item.from === 'string'
            && typeof item.to === 'string' && typeof item.why === 'string') || typeof feedback.corrected !== 'string'
          || typeof feedback.comment !== 'string') { finish({ ok: false, reason: 'server' }, 'reply'); return; }
        finish({ ok: true, feedback });
      }
    };
    void send();
    return { result, abort() { if (settled) return; controller.abort(); finish({ ok: false, reason: 'aborted' }); } };
  } };
}
