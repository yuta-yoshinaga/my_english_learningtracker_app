import test from 'node:test';
import assert from 'node:assert/strict';
import { getSpeechDiagnostics, recordSpeechEvent, restoreSpeechEvents } from '../public/js/speech/diagnostics.js';

test('speech diagnostics keeps only the last 120 events and accepts safe details', () => {
  for (let index = 0; index < 125; index++) recordSpeechEvent('result', { characters: index, isFinal: false });
  const data = getSpeechDiagnostics('test-agent');
  assert.equal(data.events.length, 120);
  assert.equal(data.events[1].detail.characters, 6);
  assert.equal(data.userAgent, 'test-agent');
  assert.equal(data.version, '2026-12-26.4');
  assert.doesNotMatch(JSON.stringify(data), /spoken words|transcript/i);
});

test('unknown recognition error codes are retained as other', () => {
  recordSpeechEvent('error', { code: 'new-webkit-error' });
  const error = getSpeechDiagnostics().events.at(-1);
  assert.deepEqual(error.detail, { code: 'other' });
  restoreSpeechEvents([{ ms: 2, name: 'error', detail: { code: 'another-new-error' } }]);
  assert.deepEqual(getSpeechDiagnostics().events.at(-2).detail, { code: 'other' });
});


test('restored diagnostics discard transcript fields from untrusted data', () => {
  restoreSpeechEvents([{ ms: 1, name: 'result', detail: { characters: 5, transcript: 'secret words' } }]);
  const data = getSpeechDiagnostics('test-agent');
  assert.doesNotMatch(JSON.stringify(data), /secret words|transcript/i);
  assert.equal(data.events[1].detail.characters, 5);
});
