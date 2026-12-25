import { APP_VERSION } from '../version.js';

const startedAt = Date.now();
const events = [];
export function recordSpeechEvent(name, detail = {}) {
  events.push({ ms: Date.now() - startedAt, name, detail });
  if (events.length > 120) events.shift();
}
export function getSpeechDiagnostics(userAgent = globalThis.navigator?.userAgent || '') {
  return { version: APP_VERSION, events: events.map(event => ({ ...event })), userAgent };
}
export function exportSpeechEvents() { return events.map(event => ({ ...event })); }
export function restoreSpeechEvents(saved = []) {
  const names = new Set(['tap', 'wait', 'start', 'onstart', 'onaudiostart', 'onspeechstart', 'result',
    'error', 'end', 'timeout', 'retry', 'recovered', 'mic request', 'mic granted', 'recorder start',
    'chunk', 'chunk total', 'recorder stop requested', 'recorder onstop', 'recorder fallback',
    'recorder error', 'tracks released', 'recorder result', 'playback play', 'playback ended',
    'playback error', 'audio reset', 'reload']);
  const fields = new Set(['attempt', 'reason', 'ms', 'code', 'characters', 'isFinal', 'source', 'size',
    'chunks', 'bytes', 'mimeType', 'name', 'saved', 'readyState', 'muted']);
  const safe = Array.isArray(saved) ? saved.slice(-120).flatMap(event => {
    if (!event || typeof event !== 'object' || !names.has(event.name)) return [];
    const detail = {};
    if (event.detail && typeof event.detail === 'object' && !Array.isArray(event.detail)) {
      for (const [key, value] of Object.entries(event.detail)) {
        const primitive = typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean';
        if (!fields.has(key) || !primitive) continue;
        if (typeof value === 'string') {
          const allowed = {
            reason: ['no-result', 'no-start', 'no-speech', 'timeout', 'aborted', 'no-data', 'stop', 'fallback'],
            code: ['network', 'no-speech', 'aborted', 'not-allowed', 'service-not-allowed', 'audio-capture'],
            source: ['sample', 'recording'],
            mimeType: ['', 'audio/mp4', 'audio/webm'],
            name: ['AbortError', 'NotAllowedError', 'NotFoundError', 'InvalidStateError', 'unknown'],
            readyState: ['live', 'ended', ''],
          };
          if (value.length > 80 || (allowed[key] && !allowed[key].includes(value))) continue;
          if (!allowed[key] && !/^[a-zA-Z0-9_-]+$/.test(value)) continue;
        }
        if (typeof value === 'number' && !Number.isFinite(value)) continue;
        detail[key] = value;
      }
    }
    return [{ ms: Number.isFinite(event.ms) ? Math.max(0, event.ms) : 0, name: event.name, detail }];
  }) : [];
  events.splice(0, events.length, ...safe);
  recordSpeechEvent('reload', {});
}
