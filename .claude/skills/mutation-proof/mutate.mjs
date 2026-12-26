// Break one literal, expect the test to fail, restore the file, expect it to pass.
// Usage: node mutate.mjs <file> <old> <new> -- <test command...>
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const [file, before, after, separator, command, ...args] = process.argv.slice(2);
if (separator !== '--' || !command) {
  console.error('usage: mutate.mjs <file> <old> <new> -- <test command...>');
  process.exit(2);
}
const original = readFileSync(file, 'utf8');
if (original.split(before).length !== 2) {
  console.error(`The old text must occur exactly once in ${file}.`);
  process.exit(2);
}
const passes = () => {
  // A mutation can cause an endless loop. Running out of time counts as a failed test.
  const run = spawnSync(command, args, { stdio: 'ignore', timeout: 45000 });
  if (run.error && run.error.code !== 'ETIMEDOUT') throw run.error;
  return run.status === 0;
};
let survived;
const restore = () => writeFileSync(file, original);
process.on('SIGINT', () => { restore(); process.exit(130); });
try {
  writeFileSync(file, original.replace(before, () => after));
  survived = passes();
} finally { restore(); }
if (!passes()) { console.log('BROKEN BASELINE: the test fails without the mutation too'); process.exit(1); }
console.log(survived ? 'NOT PROVEN: the test did not notice the mutation' : 'PROVEN: the test caught the mutation');
process.exit(survived ? 1 : 0);
