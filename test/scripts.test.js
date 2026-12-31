import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const script = new URL('../scripts/check-version.mjs', import.meta.url).pathname;
const mergeGate = new URL('../.claude/skills/release/scripts/merge-gate.sh', import.meta.url).pathname;

test('an app change needs a version that rises, not just an edited version file', t => {
  const dir = mkdtempSync(join(tmpdir(), 'version-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', args, { cwd: dir, stdio: 'ignore' });
  const commit = (version, files = {}) => {
    mkdirSync(join(dir, 'public/js'), { recursive: true });
    writeFileSync(join(dir, 'public/js/version.js'), version);
    for (const [name, text] of Object.entries(files)) {
      mkdirSync(dirname(join(dir, name)), { recursive: true });
      writeFileSync(join(dir, name), text);
    }
    git('add', '.');
    git('commit', '-q', '--allow-empty', '-m', 'change');
  };
  const check = () => spawnSync(process.execPath, [script, 'base'], { cwd: dir }).status;
  git('init', '-q');
  git('config', 'user.name', 'tester');
  git('config', 'user.email', 'tester@example.com');
  const version = text => `export const APP_VERSION = '${text}';\n`;
  commit(version('2026-12-26.9'));
  git('tag', 'base');

  commit(version('2026-12-26.9'), { 'README.md': 'docs only' });
  assert.equal(check(), 0);
  commit(version('2026-12-26.9'), { 'worker/index.js': 'changed' });
  assert.equal(check(), 1);
  commit(version('2026-12-26.9'), { 'public/js/app.js': 'changed' });
  assert.equal(check(), 1);
  commit(`${version('2026-12-26.9')}// touched\n`);
  assert.equal(check(), 1);
  commit(version('2026-12-26.1'));
  assert.equal(check(), 1);
  commit(version('2026-12-25.99'));
  assert.equal(check(), 1);
  commit(version('2026-12-26.10'));
  assert.equal(check(), 0);
  commit(version('2027-01-01.1'));
  assert.equal(check(), 0);
});


test('merge gate blocks a different PR head SHA', t => {
  const result = runMergeGate(t, 'abcdef0', [
    { name: 'Test', bucket: 'pass' }, { name: 'E2E', bucket: 'pass' },
  ]);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /head .* != expected/);
});

test('merge gate blocks a failing Test check', t => {
  const result = runMergeGate(t, '1234567', [
    { name: 'Test', bucket: 'fail' }, { name: 'E2E', bucket: 'pass' },
  ]);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /Test/);
});

test('merge gate blocks while E2E is pending', t => {
  const result = runMergeGate(t, '1234567', [
    { name: 'Test', bucket: 'pass' }, { name: 'E2E', bucket: 'pending' },
  ]);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /pending/);
});

test('merge gate reads pending and failing JSON even when gh exits nonzero', t => {
  const pending = runMergeGate(t, '1234567', [
    { name: 'Test', bucket: 'pass' }, { name: 'E2E', bucket: 'pending' },
  ]);
  assert.match(pending.stdout, /1 check\(s\) pending/);
  assert.doesNotMatch(pending.stdout, /cannot read checks/);
  const failing = runMergeGate(t, '1234567', [
    { name: 'Test', bucket: 'fail' }, { name: 'E2E', bucket: 'pass' },
  ]);
  assert.match(failing.stdout, /failing\/cancelled\/unknown: Test/);
  assert.doesNotMatch(failing.stdout, /cannot read checks/);
});

test('merge gate prints the path, line, and author of inline comments', t => {
  const result = runMergeGate(t, '1234567', [
    { name: 'Test', bucket: 'pass' }, { name: 'E2E', bucket: 'pass' },
  ], [{ path: 'a.js', line: 3, user: { login: 'reviewer' } }]);
  assert.match(result.stdout, /inline: a\.js:3 reviewer/);
});

test('merge gate passes when the head and both required checks pass', t => {
  const result = runMergeGate(t, '1234567', [
    { name: 'Test', bucket: 'pass' }, { name: 'E2E', bucket: 'pass' },
  ]);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /gate passed/);
});

function runMergeGate(t, head, checks, comments = []) {
  const dir = mkdtempSync(join(tmpdir(), 'merge-gate-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const bin = join(dir, 'bin');
  mkdirSync(bin);
  const fakeGh = join(bin, 'gh');
  writeFileSync(fakeGh, `#!/bin/sh
case "$1 $2" in
  'pr view')
    case " $* " in *' headRefOid '*) printf '%s\\n' '${head}';; *' comments '*) echo 0;; *' reviews '*) echo 0;; esac;;
  'pr checks') printf '%s\\n' '${JSON.stringify(checks)}'; if printf '%s' '${JSON.stringify(checks)}' | grep -q '"bucket":"pending"'; then exit 8; elif printf '%s' '${JSON.stringify(checks)}' | grep -q '"bucket":"fail"'; then exit 1; fi;;
  'api repos/{owner}/{repo}/pulls/42/comments') printf '%s\\n' '${JSON.stringify(comments)}' | jq -r "$4";;
  *) exit 2;;
esac
`);
  chmodSync(fakeGh, 0o755);
  return spawnSync('bash', [mergeGate, '42', '1234567'], { encoding: 'utf8', cwd: dir,
    env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, GATE_RETRY_WAIT: '0' } });
}
