import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const script = new URL('../scripts/check-version.mjs', import.meta.url).pathname;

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
