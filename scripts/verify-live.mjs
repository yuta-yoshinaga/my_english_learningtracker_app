// After a deploy: wait until the live site serves exactly the files of this checkout, then check the
// parts that only the live Worker has. New and old files can be mixed for about a minute.
import { readdir, readFile } from 'node:fs/promises';

const site = process.env.SITE_URL ?? 'https://my-english-learning-tracker.yuta-yoshinaga.workers.dev';
const root = new URL('../public/', import.meta.url);
const files = (await readdir(root, { recursive: true, withFileTypes: true }))
  .filter(entry => entry.isFile() && !['_headers', '404.html'].includes(entry.name))
  .map(entry => new URL(entry.name, `file://${entry.parentPath.replace(/\/?$/, '/')}`));

const live = (path, options) => fetch(site + path, { cache: 'no-store', signal: AbortSignal.timeout(15000), ...options });

async function differs(file) {
  const path = file.href.slice(root.href.length);
  try {
    const response = await live(path === 'index.html' ? '/' : `/${path}`);
    const same = Buffer.from(await response.arrayBuffer()).equals(await readFile(file));
    return response.ok && same ? [] : [path];
  } catch { return [path]; }
}

let inARow = 0;
let stale = [];
for (let round = 0; round < 24 && inARow < 3; round += 1) {
  if (round) await new Promise(resolve => setTimeout(resolve, 5000));
  stale = (await Promise.all(files.map(differs))).flat();
  inARow = stale.length ? 0 : inARow + 1;
  console.log(stale.length ? `waiting for ${stale.length} files` : `all ${files.length} files match (${inARow}/3)`);
}

const failures = stale.map(path => `not live: ${path}`);
if (!stale.length && inARow < 3) failures.push('the live files keep changing');
const expect = (what, actual, wanted) => { if (actual !== wanted) failures.push(`${what}: ${actual}, expected ${wanted}`); };
const pages = await Promise.all(['/', '/js/app.js', '/no-such-page'].map(async path => ({ path, headers: (await live(path)).headers })));
for (const [, name, value] of (await readFile(new URL('_headers', root), 'utf8')).matchAll(/^ +([\w-]+): (.+)$/gm)) {
  for (const { path, headers } of pages) expect(`${name} of ${path}`, headers.get(name), value.trim());
}
const missing = await live('/no-such-page');
expect('unknown page', missing.status, 404);
expect('text of the 404 page', await missing.text(), await readFile(new URL('404.html', root), 'utf8'));
// 503 here means that the PASSCODE secret is gone.
expect('speech API without a passcode', (await live('/api/check', { method: 'POST' })).status, 401);
expect('transcription without a passcode', (await live('/api/transcribe', { method: 'POST' })).status, 401);

for (const failure of failures) console.error(`FAIL ${failure}`);
if (failures.length) process.exit(1);
console.log('The live app matches this checkout, and the speech API demands a passcode.');
