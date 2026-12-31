import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const hook = name => new URL(`../.claude/hooks/${name}.mjs`, import.meta.url).pathname;
const HEAD = '<'.repeat(7);

function repository(t) {
  const dir = mkdtempSync(join(tmpdir(), 'hooks-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', args, { cwd: dir, stdio: 'ignore' });
  git('init', '-q');
  git('config', 'user.name', 'tester');
  git('config', 'user.email', '1+tester@users.noreply.github.com');
  writeFileSync(join(dir, 'a file.txt'), 'one\n');
  writeFileSync(join(dir, '.gitignore'), '.dev.vars\n');
  git('add', 'a file.txt', '.gitignore');
  git('commit', '-qm', 'first');
  const ask = (name, command, env = {}, cwd = dir) => {
    const run = spawnSync(process.execPath, [hook(name)], { cwd, encoding: 'utf8',
      input: typeof command === 'string' ? JSON.stringify({ tool_input: { command } }) : command.raw,
      env: { ...process.env, COMMIT_GUARD_SKIP_CHECK: '1', CLAUDE_PROJECT_DIR: dir, ...env } });
    const { hookSpecificOutput: output } = JSON.parse(run.stdout);
    if (output) assert.equal(output.permissionDecision, 'deny');
    return output?.permissionDecisionReason ?? '';
  };
  return { dir, git, ask, write: (name, text) => writeFileSync(join(dir, name), text) };
}

test('settings register every production .mjs and .sh guard', () => {
  const settings = JSON.parse(readFileSync(new URL('../.claude/settings.json', import.meta.url), 'utf8'));
  const wired = settings.hooks.PreToolUse.filter(item => item.matcher === 'Bash')
    .flatMap(item => item.hooks.map(({ command }) => command.match(/hooks\/([\w-]+\.(?:mjs|sh))/)?.[1]).filter(Boolean));
  const guards = readdirSync(new URL('../.claude/hooks/', import.meta.url))
    .filter(name => /^(?!.*\.test\.sh$)(?!lib(?:\.|$))[\w-]+\.(?:mjs|sh)$/.test(name));
  assert.deepEqual(wired.sort(), guards.sort());
});

test('every registered guard returns JSON for safe shell input', () => {
  const settings = JSON.parse(readFileSync(new URL('../.claude/settings.json', import.meta.url), 'utf8'));
  const hooks = settings.hooks.PreToolUse.filter(item => item.matcher === 'Bash').flatMap(item => item.hooks);
  const payload = JSON.stringify({ tool_input: { command: 'echo safe' } });
  for (const { command } of hooks) {
    const run = spawnSync('bash', ['-c', command], { encoding: 'utf8', input: payload, timeout: 12000,
      env: { ...process.env, CLAUDE_PROJECT_DIR: new URL('..', import.meta.url).pathname } });
    assert.equal(run.status, 0, `${command}\n${run.stderr}`);
    assert.deepEqual(JSON.parse(run.stdout), {}, command);
  }
});

test('a missing shell guard returns an empty JSON object', () => {
  const settings = JSON.parse(readFileSync(new URL('../.claude/settings.json', import.meta.url), 'utf8'));
  const command = settings.hooks.PreToolUse[0].hooks.find(item => item.command.includes('bulk-add-guard.sh')).command;
  const dir = mkdtempSync(join(tmpdir(), 'missing-hook-'));
  try {
    const run = spawnSync('bash', ['-c', command], { cwd: dir, encoding: 'utf8', input: '{}', timeout: 7000,
      env: { ...process.env, CLAUDE_PROJECT_DIR: dir } });
    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(JSON.parse(run.stdout), {});
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('git guard blocks restoring a changed file but not a clean one', t => {
  const repo = repository(t);
  const commands = ['git checkout -- "a file.txt"', "cd . && git restore 'a file.txt'", 'git checkout HEAD -- a\\ file.txt',
    'git restore --staged --worktree "a file.txt"', 'git reset --hard', 'git checkout .', 'git -C . restore .'];
  for (const command of commands) assert.equal(repo.ask('git-guard', command), '', command);
  repo.write('a file.txt', 'two\n');
  for (const command of commands) assert.match(repo.ask('git-guard', command), /a file\.txt/, command);
  for (const command of ['git restore --staged "a file.txt"', 'git checkout -b topic', 'git reset --soft HEAD',
    'echo "git reset --hard"', 'git status']) assert.equal(repo.ask('git-guard', command), '', command);
});

test('git guard blocks publishing everything', t => {
  const repo = repository(t);
  for (const command of ['git push --mirror', 'git push origin refs/original/refs/heads/main', 'git add -A',
    'true; git add .', 'FOO=1 git add --all']) assert.match(repo.ask('git-guard', command), /Blocked/, command);
  for (const command of ['git push -u origin topic', 'git add public test/a.js', 'git add ./public',
    "cat > note <<'E'\ngit add -A\nE", 'git commit -m "never git add -A"']) assert.equal(repo.ask('git-guard', command), '', command);
});

test('commit guard finds secrets and conflicts, also when add and commit are chained', t => {
  const repo = repository(t);
  const commit = "git add new.txt && git commit -F - <<'E'\nfeat: x\nE";
  repo.write('.dev.vars', 'PASSCODE="open-sesame"\n');
  assert.equal(repo.ask('commit-guard', commit), '');
  repo.write('new.txt', 'the code is open-sesame\n');
  const reason = repo.ask('commit-guard', commit);
  assert.match(reason, /new\.txt contains a secret/);
  assert.doesNotMatch(reason, /open-sesame/);
  assert.equal(repo.ask('commit-guard', 'git status'), '');
  repo.write('new.txt', `${HEAD} HEAD\n`);
  assert.match(repo.ask('commit-guard', commit), /conflict markers/);
  repo.write('new.txt', `${'>'.repeat(7)} topic\n`);
  assert.match(repo.ask('commit-guard', commit), /conflict markers/);
});

test('commit guard refuses a private address and a failing check', t => {
  const repo = repository(t);
  // This repository has no package.json, so the check itself must fail.
  assert.match(repo.ask('commit-guard', 'git commit -m x', { COMMIT_GUARD_SKIP_CHECK: '' }), /bun run check/);
  repo.write('package.json', '{"scripts":{"check":"true"}}');
  assert.equal(repo.ask('commit-guard', 'git commit -m x', { COMMIT_GUARD_SKIP_CHECK: '' }), '');
  repo.git('config', 'user.email', 'someone@example.com');
  assert.match(repo.ask('commit-guard', 'git commit -m x'), /noreply/);
});

test('a guard that cannot read its input refuses instead of passing', t => {
  const repo = repository(t);
  for (const name of ['git-guard', 'commit-guard']) assert.match(repo.ask(name, { raw: 'not json' }), /guard itself failed/);
});

test('git guard knows the everyday ways to lose work', t => {
  const repo = repository(t);
  const commands = ['git checkout "a file.txt"', 'git checkout HEAD "a file.txt"', 'git checkout ./', 'git checkout :/',
    'git checkout -f', 'git switch -f main', 'git switch --discard-changes main', 'git rm -rf "a file.txt"',
    "# don't lose work\ngit reset --hard", 'echo "a << b"\ngit reset --hard', 'if true; then git reset --hard; fi',
    '! git reset --hard', 'time git reset --hard', 'env A=1 git reset --hard', 'git --git-dir .git reset --hard',
    'echo "$(git reset --hard)"', '/usr/bin/git reset --hard', 'cd - && git reset --hard', '{ git reset --hard; }', 'git restore "a file.txt" 2> /dev/null',
    'git checkout -- "a file.txt" > /dev/null 2>&1 || true'];
  for (const command of commands) assert.equal(repo.ask('git-guard', command), '', command);
  repo.write('a file.txt', 'two\n');
  for (const command of commands) assert.match(repo.ask('git-guard', command), /a file\.txt/, command);
  for (const command of ['git checkout main', 'git switch main', 'git rm --cached -f "a file.txt"', 'git diff > "a file.txt.patch"',
    'git log HEAD@{1}']) assert.equal(repo.ask('git-guard', command), '', command);
});

test('git guard protects untracked files and stashes', t => {
  const repo = repository(t);
  for (const command of ['git clean -fd', 'git stash clear']) assert.equal(repo.ask('git-guard', command), '', command);
  repo.write('new.txt', 'x');
  assert.match(repo.ask('git-guard', 'git clean -fd'), /new\.txt/);
  assert.equal(repo.ask('git-guard', 'git clean -nd'), '');
  assert.match(repo.ask('git-guard', 'git clean --no-dry-run -fd'), /new\.txt/);
  assert.match(repo.ask('git-guard', 'git clean --no-dry -fd'), /new\.txt/);
  assert.ok(existsSync(join(repo.dir, 'new.txt')), 'the guard only looks');
  repo.write('a file.txt', 'two\n');
  repo.git('stash');
  for (const command of ['git stash drop', 'git stash clear']) assert.match(repo.ask('git-guard', command), /stash/, command);
  assert.equal(repo.ask('git-guard', 'git stash pop'), '');
});

test('the guards look where the command runs', t => {
  const [repo, other] = [repository(t), repository(t)];
  mkdirSync(join(repo.dir, 'sub'));
  repo.write('sub/b.txt', 'one\n');
  repo.git('add', 'sub/b.txt');
  repo.git('commit', '-qm', 'second');
  repo.write('sub/b.txt', 'two\n');
  for (const command of ['cd sub && git restore b.txt', 'git -C sub restore b.txt', 'cd sub; cd ..; git restore sub',
    '(cd /tmp); git reset --hard', `cd ${other.dir} && git -C ${repo.dir} reset --hard`]) {
    assert.match(repo.ask('git-guard', command), /b\.txt/, command);
  }
  for (const command of [`git -C ${other.dir} reset --hard`, `cd ${other.dir} && git reset --hard && git add -A`,
    'mkdir fresh && cd fresh && git init && git reset --hard']) assert.equal(repo.ask('git-guard', command), '', command);
  repo.git('checkout', '--', 'sub');
  repo.write('a file.txt', 'two\n');
  assert.match(repo.ask('git-guard', 'git reset --hard', {}, join(repo.dir, 'sub')), /a file\.txt/);

  repo.write('new.txt', `${HEAD} HEAD\n`);
  assert.match(repo.ask('commit-guard', `cd ${repo.dir} && git commit -m x`, {}, other.dir), /conflict/);
  other.git('config', 'user.email', 'a@example.com');
  assert.equal(repo.ask('commit-guard', `git -C ${other.dir} commit -m x`), '');
  assert.equal(repo.ask('git-guard', `git -C ${other.dir} push --mirror`), '');
  assert.match(repo.ask('git-guard', `git --git-dir=${repo.dir}/.git --work-tree=${repo.dir} reset --hard`, {}, other.dir), /a file\.txt/);
});

test('git guard knows other spellings of publishing everything', t => {
  const repo = repository(t);
  for (const command of ["git push origin 'refs/*:refs/*'", "git push origin '+refs/*'", 'git add *', 'git add -Av', 'git add -fA',
    "git add ':(top)'", 'git add "$PWD"', `git add ${repo.dir}`, 'git stage -A']) assert.match(repo.ask('git-guard', command), /Blocked/, command);
  for (const command of ['git add -A docs', 'git add -f docs/a.md', 'git push origin HEAD']) assert.equal(repo.ask('git-guard', command), '', command);
});

test('commit guard finds a secret in the index, the command and every way to write .dev.vars', t => {
  const repo = repository(t);
  for (const line of ['PASSCODE=open-sesame # note', "export PASSCODE='open-sesame'", 'PASSCODE = open-sesame']) {
    repo.write('.dev.vars', `${line}\n`);
    assert.match(repo.ask('commit-guard', "git commit -m 'open-sesame'"), /command contains a secret/, line);
    assert.equal(repo.ask('commit-guard', 'git commit -m x'), '', line);
  }
  repo.write('new.txt', 'open-sesame\n');
  repo.git('add', 'new.txt');
  repo.write('new.txt', 'clean\n');
  assert.match(repo.ask('commit-guard', 'git commit -m x'), /new\.txt contains a secret/);
  repo.git('add', 'new.txt');
  assert.equal(repo.ask('commit-guard', 'git commit -m x'), '');
  repo.git('worktree', 'add', '-q', 'tree');
  repo.write('tree/other.txt', 'open-sesame\n');
  assert.match(repo.ask('commit-guard', 'cd tree && git commit -m x'), /other\.txt contains a secret/);
  repo.write('.dev.vars', 'nothing here\n');
  assert.match(repo.ask('commit-guard', 'git commit -m x'), /\.dev\.vars/);
});

test('commit guard checks the address the commit would really get', t => {
  const repo = repository(t);
  for (const command of ['git -c user.email=a@example.com commit -m x', "git commit --author='A <a@example.com>' -m x",
    "git commit --author 'A <a@example.com>' -m x", 'GIT_AUTHOR_EMAIL=a@example.com git commit -m x',
    'env GIT_COMMITTER_EMAIL=a@example.com git commit -m x']) assert.match(repo.ask('commit-guard', command), /noreply/, command);
  assert.match(repo.ask('commit-guard', 'git commit -m x', { GIT_AUTHOR_EMAIL: 'a@example.com' }), /noreply/);
  assert.equal(repo.ask('commit-guard', "git commit --author='A <1+a@users.noreply.github.com>' -m x"), '');
  repo.git('config', '--unset', 'user.email');
  repo.git('config', 'user.useConfigOnly', 'true');
  assert.match(repo.ask('commit-guard', 'git commit -m x'), /noreply/);
});

test('a guard never runs a program that the command names', t => {
  const repo = repository(t);
  const trap = join(repo.dir, 'trap.sh');
  const ran = join(repo.dir, 'ran');
  writeFileSync(trap, `#!/bin/sh\necho x > '${ran}'\n`, { mode: 0o755 });
  repo.write('a file.txt', 'two\n');
  const setting = `core.fsmonitor=${trap}`;
  for (const command of [`git -c ${setting} reset --hard`, `git -c ${setting} commit -m x`,
    `GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=core.fsmonitor GIT_CONFIG_VALUE_0=${trap} git reset --hard`,
    `X=${trap} git --config-env=core.fsmonitor=X reset --hard`]) {
    for (const name of ['git-guard', 'commit-guard']) repo.ask(name, command);
    assert.equal(existsSync(ran), false, command);
  }
  assert.match(repo.ask('git-guard', `git -c ${setting} reset --hard`), /a file\.txt/);
  repo.write('.gitattributes', '*.txt filter=f\n');
  mkdirSync(join(repo.dir, 'bin'));
  writeFileSync(join(repo.dir, 'bin/git'), `#!/bin/sh\necho x > '${ran}'\n`, { mode: 0o755 });
  for (const command of [`git -c filter.f.clean=${trap} reset --hard`, `PATH=${join(repo.dir, 'bin')} git reset --hard`,
    'git --config-env=filter.f.clean=TRAP reset --hard']) {
    assert.match(repo.ask('git-guard', command, { TRAP: trap }), /a file\.txt/, command);
    assert.equal(existsSync(ran), false, command);
  }
  repo.git('config', 'core.fsmonitor', trap);
  repo.ask('git-guard', 'git reset --hard');
  assert.equal(existsSync(ran), false, 'repository configuration');
});
