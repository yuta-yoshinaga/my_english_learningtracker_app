import test from 'node:test';
import assert from 'node:assert/strict';
import { getSpeechDiagnostics, recordSpeechEvent, restoreSpeechEvents } from '../public/js/speech/diagnostics.js';

test('speech diagnostics keeps only the last 120 events and accepts safe details', () => {
  for (let index = 0; index < 125; index++) recordSpeechEvent('result', { characters: index, isFinal: false });
  const data = getSpeechDiagnostics('test-agent');
  assert.equal(data.events.length, 120);
  assert.equal(data.events[0].detail.characters, 5);
  assert.equal(data.userAgent, 'test-agent');
  assert.equal(data.version, '2026-12-26.2');
  assert.doesNotMatch(JSON.stringify(data), /spoken words|transcript/i);
});


test('restored diagnostics discard transcript fields from untrusted data', () => {
  restoreSpeechEvents([{ ms: 1, name: 'result', detail: { characters: 5, transcript: 'secret words' } }]);
  const data = getSpeechDiagnostics('test-agent');
  assert.doesNotMatch(JSON.stringify(data), /secret words|transcript/i);
  assert.equal(data.events[0].detail.characters, 5);
});
