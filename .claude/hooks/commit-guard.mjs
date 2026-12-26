// PreToolUse(Bash): check a commit before it is made. It reads the working tree as well as the index, because
// `git add … && git commit …` arrives as one command and nothing is staged yet at this point.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { gitAs, gitCommands, inProject, repositoryOf, runGuard } from './lib.mjs';

const ASSIGNMENT = /^[ \t]*(?:export[ \t]+)?\w+[ \t]*=[ \t]*(?:"([^"\n]*)"|'([^'\n]*)'|([^#\n]*))/gm;
const NOREPLY = /@users\.noreply\.github\.com>/;

/** Values of .dev.vars. A linked worktree has none of its own, so the main checkout is read too. */
function secretValues(folders) {
  return folders.map(folder => join(folder, '.dev.vars')).filter(file => existsSync(file)).flatMap(file => {
    const values = [...readFileSync(file, 'utf8').matchAll(ASSIGNMENT)]
      .map(match => (match[1] ?? match[2] ?? match[3]).trim()).filter(value => value.length >= 6);
    if (!values.length) throw new Error('.dev.vars has no value to look for');
    return values;
  });
}

function hasPrivateAddress(item) {
  const at = item.args.findIndex(arg => /^--author(=|$)/.test(arg));
  if (at >= 0 && !NOREPLY.test(item.args[at] + item.args[at + 1])) return true;
  try { return ['GIT_AUTHOR_IDENT', 'GIT_COMMITTER_IDENT'].some(name => !NOREPLY.test(gitAs(item, 'var', name))); }
  catch { return true; } // Git knows no address at all.
}

function problemIn(text, secrets) {
  if (secrets.some(value => text.includes(value))) return 'contains a secret from .dev.vars';
  return /^(<{7}|>{7}) /m.test(text) ? 'has merge conflict markers' : '';
}

function refusal(item, command) {
  if (hasPrivateAddress(item)) {
    return 'Blocked: this public repository uses a GitHub noreply address. Set user.email for this repository first.';
  }
  const top = gitAs(item, 'rev-parse', '--show-toplevel').trim();
  const root = { dir: top };
  const list = (...args) => gitAs(root, ...args, '-z').split('\0').filter(Boolean);
  const secrets = secretValues([...new Set([top, dirname(repositoryOf(item))])]);
  if (secrets.some(value => command.includes(value))) return 'Blocked: the command contains a secret from .dev.vars.';

  for (const file of new Set(list('ls-files', '--cached', '--others', '--exclude-standard'))) {
    const path = join(top, file);
    if (!existsSync(path) || !statSync(path).isFile()) continue;
    const problem = problemIn(readFileSync(path, 'utf8'), secrets);
    if (problem) return `Blocked: ${file} ${problem}.`;
  }
  for (const file of list('diff', '--cached', '--name-only', '--diff-filter=d')) {
    const problem = problemIn(gitAs(root, 'show', `:${file}`), secrets);
    if (problem) return `Blocked: the staged version of ${file} ${problem}.`;
  }

  // Tests of this hook set the variable, or the suite would start itself.
  if (process.env.COMMIT_GUARD_SKIP_CHECK) return undefined;
  const check = spawnSync('bun', ['run', 'check'], { cwd: top, encoding: 'utf8', timeout: 100000, maxBuffer: 2 ** 26 });
  if (check.error) return `Blocked: could not run \`bun run check\` (${check.error.message}).`;
  if (check.status !== 0) {
    const output = `${check.stdout}\n${check.stderr}`;
    const from = output.indexOf('failing tests:');
    return `Blocked: \`bun run check\` failed.\n${from < 0 ? output.slice(-3000) : output.slice(from, from + 3000)}`;
  }
  return undefined;
}

runGuard(command => {
  for (const item of gitCommands(command)) {
    const reason = item.name === 'commit' && inProject(item) ? refusal(item, command) : undefined;
    if (reason) return reason;
  }
  return undefined;
});
