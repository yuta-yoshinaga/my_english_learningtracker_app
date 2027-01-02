// The Worker and the app each check the shape of the feedback. Here the real reply of one goes into the other.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createFeedbackClient } from '../public/js/speech/feedback-client.js';
import { handle } from '../worker/index.js';

const mistake = word => ({ from: word, to: `${word}s`, why: '複数形にします。' });
const feedback = mistakes => ({ answered: true, mistakes, corrected: 'I like dogs.', comment: '伝わりました。' });

async function ask({ run, passcode = 'good', allowed = true }) {
  const env = { PASSCODE: 'good', LIMITER: { limit: async () => ({ success: allowed }) },
    AI: { run: async () => run() }, ASSETS: { fetch: async () => assert.fail('not an API path') } };
  const saved = { get: () => passcode, clear() { this.cleared = true; } };
  const client = createFeedbackClient({ passcode: saved,
    fetch: (path, init) => handle(new Request(new URL(path, 'https://app.test'), init), env) });
  return { ...await client.ask('What do you like?', 'I like dog.').result, cleared: Boolean(saved.cleared) };
}
const says = content => () => ({ choices: [{ message: { content: JSON.stringify(content) } }] });

for (const [name, expected] of [
  ['no mistakes', feedback([])],
  ['three mistakes', feedback([mistake('dog'), mistake('cat'), mistake('bird')])],
  ['an answer beside the question', { ...feedback([]), answered: false }]
]) test(`the app accepts what the Worker sends: ${name}`, async () => {
  assert.deepEqual(await ask({ run: says(expected) }), { ok: true, feedback: expected, cleared: false });
});

test('the app understands how the Worker refuses', async t => {
  t.mock.method(console, 'error', () => {});
  assert.deepEqual(await ask({ run: assert.fail, passcode: 'old' }), { ok: false, reason: 'passcode-wrong', cleared: true });
  assert.deepEqual(await ask({ run: assert.fail, allowed: false }), { ok: false, reason: 'busy', cleared: false });
  assert.deepEqual(await ask({ run: says({ answered: true }) }), { ok: false, reason: 'server', code: 'http-502', cleared: false });
  const four = feedback(['dog', 'cat', 'bird', 'fish'].map(mistake));
  assert.deepEqual(await ask({ run: says(four) }), { ok: false, reason: 'server', code: 'http-502', cleared: false });
});
