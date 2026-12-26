import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { resolve } from 'node:path';

const PREFIXES = new Set(['{', 'if', 'then', 'elif', 'else', 'while', 'until', 'do', '!', 'time', 'command', 'env', 'exec']);
const TAKES_VALUE = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace']);

/**
 * Split a shell command line into argument lists without running anything. Subshells and command
 * substitutions are enclosed in '(' and ')'. Comments, redirections and heredoc bodies are dropped.
 */
export function simpleCommands(text) {
  const out = [];
  const heredocs = [];
  let index = 0;

  function skipHeredocBodies() {
    while (heredocs.length && index < text.length) {
      const end = text.indexOf('\n', index + 1);
      const line = text.slice(index + 1, end < 0 ? text.length : end);
      index = end < 0 ? text.length : end;
      if ((heredocs[0].tabs ? line.replace(/^\t+/, '') : line) === heredocs[0].word) heredocs.shift();
    }
  }

  function parse(nested) {
    let words = [];
    let word = null;
    let quote = '';
    let target = null;
    const endWord = () => {
      if (word === null) return;
      if (!target) words.push(word);
      else if (target.heredoc) heredocs.push({ word, tabs: target.tabs });
      target = null;
      word = null;
    };
    const endCommand = () => { endWord(); target = null; if (words.length) out.push(words); words = []; };
    const substitute = () => { out.push('('); parse(true); out.push(')'); };

    for (; index < text.length; index += 1) {
      const char = text[index];
      if (quote === "'") {
        if (char === quote) quote = ''; else word += char;
      } else if (char === '\\') {
        const next = text[++index] ?? '';
        if (next !== '\n') word = (word ?? '') + next;
      } else if (char === '$' && text[index + 1] === '(') {
        word ??= '';
        index += 2;
        substitute();
      } else if (quote) {
        if (char === quote) quote = ''; else word += char;
      } else if (char === '"' || char === "'") {
        quote = char;
        word ??= '';
      } else if (char === '#' && word === null) {
        while (index + 1 < text.length && text[index + 1] !== '\n') index += 1;
      } else if (char === '>' || char === '<' || (char === '&' && text[index + 1] === '>')) {
        if (/^\d+$/.test(word ?? '')) word = null;
        endWord();
        const [operator] = text.slice(index).match(/^(?:<<<|<<-?|&>>?|[<>]&|>>|>\||<>|[<>])/);
        target = { heredoc: /^<<-?$/.test(operator), tabs: operator === '<<-' };
        index += operator.length - 1;
      } else if (char === '(') {
        endCommand();
        index += 1;
        substitute();
      } else if (char === ')' && nested) break;
      else if (/[;|&\n)]/.test(char)) {
        endCommand();
        if (char === '\n' && heredocs.length) { skipHeredocBodies(); index -= 1; }
      } else if (/\s/.test(char)) endWord();
      else word = (word ?? '') + char;
    }
    endCommand();
  }

  parse(false);
  return out;
}

/**
 * The git commands of a command line, each with the directory, variables and global options it runs with.
 * A `cd` to a path with variables is not followed.
 */
export function gitCommands(source, start = process.cwd()) {
  const found = [];
  const outer = [];
  let cwd = start;
  for (const words of simpleCommands(source)) {
    if (words === '(') { outer.push(cwd); continue; }
    if (words === ')') { cwd = outer.pop(); continue; }
    const env = {};
    let at = 0;
    for (; at < words.length; at += 1) {
      const assignment = words[at].match(/^(\w+)=(.*)$/s);
      if (assignment) env[assignment[1]] = assignment[2];
      else if (!PREFIXES.has(words[at])) break;
    }
    const name = words[at]?.split('/').pop();
    if (name === 'cd') {
      const to = words.slice(at + 1).find(word => !/^-./.test(word)) ?? homedir();
      if (to !== '-' && !to.includes('$')) cwd = resolve(cwd, to.replace(/^~(?=\/|$)/, homedir()));
    }
    if (name !== 'git') continue;
    let dir = cwd;
    const globals = [];
    for (at += 1; words[at]?.startsWith('-'); at += 1) {
      const option = words[at];
      if (!TAKES_VALUE.has(option)) globals.push(option);
      else if (option === '-C') dir = resolve(dir, words[++at] ?? '.');
      else globals.push(option, words[++at] ?? '');
    }
    if (words[at]) found.push({ name: words[at], args: words.slice(at + 1), dir, env, globals });
  }
  return found;
}

// The guards run before the user has allowed the command, so nothing in it may make git start a program.
// Only what decides the repository and the author is passed on.
const SAFE_ENV = /^(?:EMAIL|GIT_(?:AUTHOR|COMMITTER)_(?:NAME|EMAIL)|GIT_DIR|GIT_WORK_TREE)$/;
const SAFE_CONFIG = /^user\.(?:name|email|useconfigonly)=/i;

function safeGlobals(globals) {
  const safe = [];
  for (let at = 0; at < globals.length; at += 1) {
    const option = globals[at];
    if (/^--(?:git-dir|work-tree)=/.test(option)) safe.push(option);
    if (!TAKES_VALUE.has(option)) continue;
    const value = globals[++at];
    if (option === '-c' ? SAFE_CONFIG.test(value) : option !== '--namespace') safe.push(option, value);
  }
  return safe;
}

/** Run a read-only git command where, and as, the given command would run. */
export const gitAs = ({ dir, env = {}, globals = [] }, ...args) => execFileSync('git',
  [...safeGlobals(globals), '-c', 'core.fsmonitor=false', ...args], {
    cwd: dir, encoding: 'utf8', maxBuffer: 2 ** 26, stdio: ['ignore', 'pipe', 'ignore'],
    env: { ...process.env, ...Object.fromEntries(Object.entries(env).filter(([name]) => SAFE_ENV.test(name))) }
  });

/** The shared .git directory, or nothing when the directory is missing or not in a repository. */
export function repositoryOf(item) {
  if (!existsSync(item.dir)) return undefined;
  try { return realpathSync(resolve(item.dir, gitAs(item, 'rev-parse', '--git-common-dir').trim())); }
  catch { return undefined; }
}

/** Is this command about this project, and not about some scratch repository? */
export const inProject = item => repositoryOf(item) === repositoryOf({ dir: process.env.CLAUDE_PROJECT_DIR ?? process.cwd() });

/** Run a guard: it returns a reason to refuse the command, or nothing to let it pass. */
export function runGuard(guard) {
  let reason;
  try {
    const command = JSON.parse(readFileSync(0, 'utf8')).tool_input?.command ?? '';
    reason = guard(command);
  } catch (error) {
    // A guard that broke must say so: passing quietly would look like a check that succeeded.
    reason = `The guard itself failed (${error.message}). Fix .claude/hooks before going on.`;
  }
  process.stdout.write(JSON.stringify(reason ? { hookSpecificOutput: {
    hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason } } : {}));
}
