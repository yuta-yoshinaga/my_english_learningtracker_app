// PreToolUse(Bash): refuse git commands that lose uncommitted work or publish what must stay private.
// It catches slips, not intent: commands hidden in scripts, `bash -c` or variables are not seen.
import { resolve } from 'node:path';
import { gitAs, gitCommands, inProject, repositoryOf, runGuard } from './lib.mjs';

const EVERYTHING = ':/';
const plain = args => args.filter(arg => !arg.startsWith('-'));

/** Is a flag given, also inside combined short flags such as -fd? */
const has = (args, ...flags) => args.some(arg => flags.some(flag =>
  flag.length === 2 ? /^-[a-zA-Z]+$/.test(arg) && arg.includes(flag[1]) : arg === flag));

function overwrittenPaths({ name, args }) {
  if (name === 'reset') return args.includes('--hard') ? [EVERYTHING] : [];
  if (name === 'switch') return has(args, '-f', '--force', '--discard-changes') ? [EVERYTHING] : [];
  if (name === 'rm') return has(args, '-f', '--force') && !args.includes('--cached') ? plain(args) : [];
  if (name === 'restore') return has(args, '-S', '--staged') && !has(args, '-W', '--worktree') ? [] : plain(args);
  if (name === 'checkout') {
    if (args.includes('--')) return args.slice(args.indexOf('--') + 1);
    if (has(args, '-f', '--force')) return [EVERYTHING];
    // A branch name matches no changed path, so it does no harm here.
    return has(args, '-b', '-B', '--orphan') ? [] : plain(args);
  }
  return [];
}

function lostWork(item) {
  const { name, args } = item;
  if (name === 'stash' && ['drop', 'clear'].includes(args[0])) return gitAs(item, 'stash', 'list');
  if (name === 'clean' && has(args, '-f', '--force')) {
    // Git accepts shortened options, and any spelling of --no-dry-run would make this call delete files.
    return gitAs(item, 'clean', '-n', ...args.filter(arg => !arg.startsWith('--no-d')));
  }
  const paths = overwrittenPaths(item);
  if (!paths.length) return '';
  // Git refuses paths outside the repository, and then the real command fails as well.
  try { return gitAs(item, 'status', '--porcelain', '--untracked-files=no', '--', ...paths); } catch { return ''; }
}

function stagesEverything(item) {
  const paths = plain(item.args);
  if (!paths.length) return has(item.args, '-A', '--all');
  const top = gitAs(item, 'rev-parse', '--show-toplevel').trim();
  return paths.some(path => ['.', './', '..', '*', ':/', ':(top)', '$PWD'].includes(path) || resolve(item.dir, path) === top);
}

runGuard(command => {
  for (const item of gitCommands(command)) {
    if (!repositoryOf(item)) continue;
    if (item.name === 'push' && inProject(item)
      && item.args.some(arg => arg === '--mirror' || arg.includes('refs/original') || /^\+?refs\/\*/.test(arg))) {
      return 'Blocked: this would publish local-only refs. refs/original holds private commit metadata. Push named branches only.';
    }
    if (['add', 'stage'].includes(item.name) && inProject(item) && stagesEverything(item)) {
      return 'Blocked: this repository is public, so stage named paths instead of everything.';
    }
    const lost = lostWork(item).trimEnd();
    if (lost) {
      return `Blocked: this discards work that is not committed (files or stash entries), for good.\n${lost.slice(0, 2000)}\n`
        + 'Commit it first, or use `git stash push -- <paths>`. If it really should go, ask the user.';
    }
  }
  return undefined;
});
