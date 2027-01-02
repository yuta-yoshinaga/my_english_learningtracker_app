// Run with: node scripts/feedback-eval.mjs [--models]
// Cloudflare usage is billed; do not run from bun run check or CI.
// Requires wrangler login.
import { getPlatformProxy } from 'wrangler';
import { fileURLToPath } from 'node:url';
import { feedback, MODEL } from '../worker/feedback.js';
import { RIGHT, WRONG, exitCode, judge } from './feedback-cases.mjs';

const { env, dispose } = await getPlatformProxy({ configPath: fileURLToPath(new URL('../wrangler.jsonc', import.meta.url)), persist: false });
try {
  const items = [...WRONG, ...RIGHT];
  if (process.argv.includes('--models')) {
    const { ALL_CARDS } = await import('../public/js/content/index.js');
    items.push(...ALL_CARDS.filter(card => card.kind === 'talk').flatMap(card => card.models.map(model => ({ question: card.questionEn, answer: model }))));
  }

  const results = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(6, items.length) }, async () => {
    while (next < items.length) {
      const index = next++;
      const item = items[index];
      const started = Date.now();
      let timer;
      let reply = null;
      let error;
      try {
        reply = await Promise.race([
          feedback(item.question, item.answer, env),
          new Promise((_, reject) => {
            timer = setTimeout(() => {
              const timeout = new Error('feedback timed out after 20 seconds');
              timeout.name = 'TimeoutError';
              reject(timeout);
            }, 20000);
          })
        ]);
      } catch (caught) {
        error = { name: caught?.name ?? 'Error', message: String(caught?.message ?? caught).slice(0, 200) };
      } finally {
        clearTimeout(timer);
      }
      results[index] = { item, reply, error, ms: Date.now() - started, verdict: judge(item, reply) };
    }
  }));

  const counts = Object.fromEntries(['ok', 'missed', 'changed', 'failed', 'unanswered'].map(verdict => [verdict, results.filter(result => result.verdict === verdict).length]));
  const times = results.map(result => result.ms).sort((a, b) => a - b);
  const middle = Math.floor(times.length / 2);
  const median = times.length % 2 ? times[middle] : Math.round((times[middle - 1] + times[middle]) / 2);
  console.log(`${MODEL} | ${items.length}件 | ok ${counts.ok}, missed ${counts.missed}, changed ${counts.changed}, failed ${counts.failed}, unanswered ${counts.unanswered} | 中央値 ${median} ms | 最大 ${Math.max(...times)} ms`);
  for (const result of results.filter(entry => entry.verdict !== 'ok')) {
    const correction = result.error ? `${result.error.name}: ${result.error.message}` : result.reply?.corrected ?? 'no corrected text';
    console.log(`${result.verdict} | ${result.item.answer} => ${correction}`);
  }
  process.exitCode = exitCode(results.map(result => result.verdict));
} finally {
  await dispose();
}
