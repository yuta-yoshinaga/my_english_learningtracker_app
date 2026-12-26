import test from 'node:test';
import assert from 'node:assert/strict';
import { resetFailedHint, speechMessage } from '../public/js/ui/messages.js';

const iphone = { userAgent: 'Mozilla iPhone', platform: 'iPhone', maxTouchPoints: 5 };
const desktop = { userAgent: 'Mozilla Chrome', platform: 'Linux', maxTouchPoints: 0 };

test('Safari wording for unheard speech appears on iOS only', () => {
  for (const reason of ['no-start', 'no-result']) {
    assert.match(speechMessage(reason, iphone), /Safari/);
    assert.doesNotMatch(speechMessage(reason, desktop), /Safari/);
  }
  assert.match(resetFailedHint(iphone), /Safari のタブ/);
  assert.doesNotMatch(resetFailedHint(desktop), /Safari|立て直/);
});
