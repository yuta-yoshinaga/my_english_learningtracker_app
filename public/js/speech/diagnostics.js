import { APP_VERSION } from '../version.js';

const startedAt = Date.now();
const events = [];
let navigationType = 'unknown';
try {
  const type = globalThis.performance?.getEntriesByType?.('navigation')?.[0]?.type;
  if (['navigate', 'reload', 'back_forward'].includes(type)) navigationType = type;
} catch {}
events.push({ ms: 0, name: 'page load', detail: { type: navigationType } });
export function recordSpeechEvent(name, detail = {}) {
  const knownCodes = ['network', 'no-speech', 'aborted', 'not-allowed', 'service-not-allowed', 'audio-capture'];
  if (name === 'error' && typeof detail.code === 'string' && !knownCodes.includes(detail.code)) {
    detail = { ...detail, code: 'other' };
  }
  events.push({ ms: Date.now() - startedAt, name, detail });
  if (events.length > 120) events.splice(events[0]?.name === 'page load' ? 1 : 0, 1);
}
export function getSpeechDiagnostics(userAgent = globalThis.navigator?.userAgent || '') {
  return { version: APP_VERSION, events: events.map(event => ({ ...event })), userAgent };
}
