import test from 'node:test';
import assert from 'node:assert/strict';
import { speechMessage } from '../public/js/ui/messages.js';
import { isIOS } from '../public/js/core/device.js';

test('every reason of the speech service has its own message', () => {
  const fallback = speechMessage('something-new');
  for (const reason of ['passcode', 'passcode-wrong', 'offline', 'busy', 'server', 'no-data', 'no-speech']) {
    assert.notEqual(speechMessage(reason), fallback, reason);
  }
  assert.equal(speechMessage('aborted'), '');
});

test('iOS detection covers iPhone and iPad but not desktops', () => {
  assert.equal(isIOS({ userAgent: 'Mozilla iPhone' }), true);
  assert.equal(isIOS({ userAgent: 'Mozilla', platform: 'MacIntel', maxTouchPoints: 5 }), true);
  assert.equal(isIOS({ userAgent: 'Mozilla', platform: 'MacIntel', maxTouchPoints: 0 }), false);
  assert.equal(isIOS({ userAgent: 'Mozilla Chrome', platform: 'Linux', maxTouchPoints: 5 }), false);
  assert.equal(isIOS(), false);
});
