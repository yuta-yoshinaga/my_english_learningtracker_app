import { feedback, validInput } from './feedback.js';

const MODEL = '@cf/openai/whisper-large-v3-turbo';
// The app stops a recording after 60 s, which is about 1.3 MB on an iPhone.
const MAX_BYTES = 3 * 1024 * 1024;
const encoder = new TextEncoder();

function logFailure(operation, error) {
  const kind = error?.message === 'invalid-model-output' ? 'invalid-model-output' : error?.name || 'Error';
  const number = typeof error?.message === 'string' ? error.message.match(/^(\d{4}):/)?.[1] : undefined;
  console.error(`${operation} failed ${kind}${number ? ` ${number}` : ''}`);
}

const reply = (status, body) => new Response(body === undefined ? null : JSON.stringify(body), {
  status,
  headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }
});
const refuse = (status, error) => reply(status, { error });

// One IPv6 connection owns a whole /64, so the limit counts that network, not each address.
export function clientKey(address) {
  if (!address) return 'unknown';
  if (!address.includes(':')) return address;
  const [head, tail] = address.toLowerCase().split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const gap = tail === undefined ? 0 : Math.max(0, 8 - left.length - right.length);
  return [...left, ...Array(gap).fill('0'), ...right].slice(0, 4).map(part => part.replace(/^0+(?=.)/, '')).join(':');
}

async function samePasscode(given, expected) {
  // Comparing digests keeps the time independent of how many characters match.
  const [a, b] = await Promise.all([given, expected].map(async text =>
    new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(text)))));
  let difference = 0;
  for (let index = 0; index < a.length; index += 1) difference |= a[index] ^ b[index];
  return difference === 0;
}

function toBase64(bytes) {
  let binary = '';
  for (let start = 0; start < bytes.length; start += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(start, start + 0x8000));
  }
  return btoa(binary);
}

async function readLimited(request, maximum = MAX_BYTES) {
  if (Number(request.headers.get('content-length')) > maximum) return null;
  const chunks = [];
  let size = 0;
  for await (const chunk of request.body ?? []) {
    size += chunk.byteLength;
    if (size > maximum) return null;
    chunks.push(chunk);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return bytes;
}

async function giveFeedback(request, env) {
  if (!(request.headers.get('content-type') || '').toLowerCase().startsWith('application/json')) return refuse(415, 'type');
  const bytes = await readLimited(request, 16 * 1024);
  if (!bytes) return refuse(413, 'too-large');
  let input;
  try { input = JSON.parse(new TextDecoder().decode(bytes)); } catch { return refuse(400, 'invalid'); }
  if (!validInput(input)) return refuse(400, 'invalid');
  if (input.question.length > 300 || input.answer.length > 1000) return refuse(413, 'too-large');
  try {
    return reply(200, await feedback(input.question, input.answer, env));
  } catch (error) {
    logFailure('feedback', error);
    return refuse(502, 'feedback');
  }
}

async function transcribe(request, env) {
  if (!(request.headers.get('content-type') || '').startsWith('audio/')) return refuse(415, 'type');
  const bytes = await readLimited(request);
  if (!bytes) return refuse(413, 'too-large');
  if (!bytes.length) return refuse(400, 'empty');
  try {
    // No prompt with the expected sentence: it would pull the transcript toward the right answer.
    const result = await env.AI.run(MODEL, { audio: toBase64(bytes), language: 'en', task: 'transcribe',
      vad_filter: true, condition_on_previous_text: false });
    return reply(200, { text: String(result?.text ?? '').trim() });
  } catch (error) {
    logFailure('transcription', error);
    return refuse(502, 'transcription');
  }
}

/** Serve the speech API; every other path is a static file. Audio and text are never stored or logged. */
export async function handle(request, env) {
  const { pathname } = new URL(request.url);
  if (!pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
  if (pathname !== '/api/transcribe' && pathname !== '/api/check' && pathname !== '/api/feedback') return refuse(404, 'not-found');
  if (request.method !== 'POST') return refuse(405, 'method');
  if (!env.PASSCODE) return refuse(503, 'not-configured');
  const { success } = await env.LIMITER.limit({ key: clientKey(request.headers.get('cf-connecting-ip')) });
  if (!success) return refuse(429, 'busy');
  if (!await samePasscode(request.headers.get('x-passcode') || '', env.PASSCODE)) return refuse(401, 'passcode');
  if (pathname === '/api/check') return reply(204);
  return pathname === '/api/feedback' ? giveFeedback(request, env) : transcribe(request, env);
}

export default { fetch: handle };
