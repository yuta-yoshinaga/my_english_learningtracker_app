/** @type {ReadonlyMap<string, string>} */
const contractions = new Map(Object.entries({
  "it's": 'it is', "that's": 'that is', "there's": 'there is', "he's": 'he is', "she's": 'she is', "what's": 'what is',
  "something's": 'something is', "everything's": 'everything is', "nothing's": 'nothing is', "who's": 'who is',
  "where's": 'where is', "how's": 'how is', "here's": 'here is',
  "i'm": 'i am', "i'll": 'i will', "i'd": 'i would', "i've": 'i have',
 "you're": 'you are', "we're": 'we are', "they're": 'they are',
    "we'll": 'we will', "you'll": 'you will', "they'll": 'they will', "he'll": 'he will', "she'll": 'she will', "it'll": 'it will',
    "you've": 'you have', "we've": 'we have', "they've": 'they have', "haven't": 'have not', "hasn't": 'has not',
  "don't": 'do not', "doesn't": 'does not', "didn't": 'did not',
 "isn't": 'is not', "aren't": 'are not', "wasn't": 'was not',
    "weren't": 'were not',
  "can't": 'can not', cannot: 'can not', "won't": 'will not',
 "couldn't": 'could not', "shouldn't": 'should not', "wouldn't": 'would not',
    "let's": 'let us'
}));

/** @param {unknown} text @returns {string[]} */
export function tokenize(text) {
  if (typeof text !== 'string' || !text.trim()) return [];
  const normalized = text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
  const raw = normalized.match(/[a-z0-9]+(?:'[a-z0-9]+)*/g) ?? [];
  return raw.flatMap(word => (word === 'ok' ? 'okay' : contractions.get(word) ?? word).split(' '));
}

/** @param {string|unknown} expected @param {string|unknown} actual @returns {{type:'same'|'missing'|'extra',word:string}[]} */
export function diffWords(expected, actual) {
  const a = tokenize(expected), b = tokenize(actual);
  const dp = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const out = [];
  let i = 0, j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { out.push({ type: 'same', word: a[i++] }); j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) out.push({ type: 'missing', word: a[i++] });
    else out.push({ type: 'extra', word: b[j++] });
  }
  while (i < a.length) out.push({ type: 'missing', word: a[i++] });
  while (j < b.length) out.push({ type: 'extra', word: b[j++] });
  return out;
}

/** @param {string|unknown} expected @param {string|unknown} actual @returns {number} */
export function similarity(expected, actual) {
  const a = tokenize(expected), b = tokenize(actual);
  if (!a.length && !b.length) return 0;
  let common = 0;
  for (const item of diffWords(expected, actual)) if (item.type === 'same') common++;
  return 2 * common / (a.length + b.length);
}
