// The version shown in the app tells which code a phone runs, so it must rise when the code changes.
// Usage: node scripts/check-version.mjs <base-ref>
import { execFileSync } from 'node:child_process';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' });
const base = process.argv[2];
if (!base) throw new Error('usage: check-version.mjs <base-ref>');
const start = git('merge-base', base, 'HEAD').trim();

function versionAt(commit) {
  const match = git('show', `${commit}:public/js/version.js`).match(/APP_VERSION = '(\d{4}-\d{2}-\d{2})\.(\d+)'/);
  if (!match) throw new Error(`No APP_VERSION like '2026-12-26.1' at ${commit}`);
  return { day: match[1], count: Number(match[2]) };
}

const changed = git('diff', '--name-only', start, 'HEAD', '--', 'public', 'worker').trim();
const [before, after] = [versionAt(start), versionAt('HEAD')];
const rose = after.day > before.day || (after.day === before.day && after.count > before.count);
if (changed && !rose) {
  console.error(`The app changed, so raise APP_VERSION in public/js/version.js (now ${after.day}.${after.count}):\n${changed}`);
  process.exit(1);
}
console.log(changed ? 'APP_VERSION rose with the app.' : 'The app did not change.');
