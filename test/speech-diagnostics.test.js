import test from 'node:test';
import assert from 'node:assert/strict';
import { getSpeechDiagnostics, recordSpeechEvent } from '../public/js/speech/diagnostics.js';
import { APP_VERSION } from '../public/js/version.js';

test('speech diagnostics keeps only the last 120 events and accepts safe details', () => {
  for (let index = 0; index < 125; index++) recordSpeechEvent('result', { characters: index, isFinal: false });
  const data = getSpeechDiagnostics('test-agent');
  assert.equal(data.events.length, 120);
  assert.equal(data.events[1].detail.characters, 6);
  assert.equal(data.userAgent, 'test-agent');
  assert.equal(data.version, APP_VERSION);
  assert.doesNotMatch(JSON.stringify(data), /spoken words|transcript/i);
});

test('unknown recognition error codes are retained as other', () => {
  recordSpeechEvent('error', { code: 'new-webkit-error' });
  const error = getSpeechDiagnostics().events.at(-1);
  assert.deepEqual(error.detail, { code: 'other' });
});
