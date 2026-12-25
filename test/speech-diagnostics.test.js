import test from 'node:test';
import assert from 'node:assert/strict';
import { getSpeechDiagnostics, recordSpeechEvent } from '../public/js/speech/diagnostics.js';

test('speech diagnostics keeps only the last 60 events and accepts safe details', () => {
  for (let index = 0; index < 65; index++) recordSpeechEvent('result', { characters: index, isFinal: false });
  const data = getSpeechDiagnostics('test-agent');
  assert.equal(data.events.length, 60);
  assert.equal(data.events[0].detail.characters, 5);
  assert.equal(data.userAgent, 'test-agent');
  assert.doesNotMatch(JSON.stringify(data), /spoken words|transcript/i);
});
