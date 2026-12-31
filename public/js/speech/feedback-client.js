export function createFeedbackClient({ passcode, fetch: request = (...args) => globalThis.fetch(...args),
  setTimeout: schedule = globalThis.setTimeout, clearTimeout: cancel = globalThis.clearTimeout, timeoutMs = 20000 }) {
  return { ask(question, answer) {
    if (!passcode?.get()) return { result: Promise.resolve({ ok: false, reason: 'passcode' }), abort() {} };
    const controller = new AbortController();
    let settled = false;
    let timedOut = false;
    let timer;
    let resolveResult;
    const result = new Promise(resolve => { resolveResult = resolve; });
    const finish = value => {
      if (settled) return;
      settled = true;
      cancel(timer);
      resolveResult(value);
    };
    timer = schedule(() => { timedOut = true; controller.abort(); finish({ ok: false, reason: 'offline' }); }, timeoutMs);
    Promise.resolve().then(() => request('/api/feedback', { method: 'POST', headers: {
      'content-type': 'application/json', 'x-passcode': passcode.get()
    }, body: JSON.stringify({ question, answer }), signal: controller.signal })).then(async response => {
      if (settled) return;
      if (response.status === 401) { passcode.clear(); finish({ ok: false, reason: 'passcode-wrong' }); return; }
      if (response.status === 429) { finish({ ok: false, reason: 'busy' }); return; }
      if (!response.ok) { finish({ ok: false, reason: 'server' }); return; }
      let feedback;
      try { feedback = await response.json(); } catch { finish({ ok: false, reason: 'server' }); return; }
      if (!feedback || typeof feedback.answered !== 'boolean' || !Array.isArray(feedback.mistakes)
        || feedback.mistakes.length > 3 || !feedback.mistakes.every(item => item && typeof item.from === 'string'
          && typeof item.to === 'string' && typeof item.why === 'string') || typeof feedback.corrected !== 'string'
        || typeof feedback.comment !== 'string') { finish({ ok: false, reason: 'server' }); return; }
      finish({ ok: true, feedback });
    }).catch(() => finish({ ok: false, reason: timedOut ? 'offline' : controller.signal.aborted ? 'aborted' : 'offline' }));
    return { result, abort() { if (settled) return; controller.abort(); finish({ ok: false, reason: 'aborted' }); } };
  } };
}
