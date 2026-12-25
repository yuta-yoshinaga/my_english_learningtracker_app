const startedAt = Date.now();
const events = [];

export function recordSpeechEvent(name, detail = {}) {
  events.push({ ms: Date.now() - startedAt, name, detail });
  if (events.length > 60) events.shift();
}

export function getSpeechDiagnostics(userAgent = globalThis.navigator?.userAgent || '') {
  return { events: events.map(event => ({ ...event })), userAgent };
}
