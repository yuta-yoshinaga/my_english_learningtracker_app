import { tokenize, diffWords, similarity } from './text.js';

/** @param {string} text @param {string} pattern @returns {boolean} */
export function matchesPattern(text, pattern) {
  if (typeof text !== 'string' || typeof pattern !== 'string') return false;
  const words = tokenize(text);
  const parts = pattern.toLowerCase().replace(/[‘’]/g, "'").match(/\*er|\*|[a-z0-9]+(?:'[a-z0-9]+)*/g) ?? [];
  const expanded = parts.flatMap(part => part === '*' || part === '*er' ? [part] : tokenize(part));
  if (!words.length || !expanded.length) return false;
  const fits = (wi, pi) => {
    if (pi === expanded.length) return true;
    const part = expanded[pi];
    if (part === '*') return wi < words.length && Array.from({ length: words.length - wi }, (_, n) => n + 1).some(n => fits(wi + n, pi + 1));
    if (part === '*er') return wi < words.length && words[wi].endsWith('er') && words[wi].length >= 4 && fits(wi + 1, pi + 1);
    return wi < words.length && words[wi] === part && fits(wi + 1, pi + 1);
  };
  return Array.from({ length: words.length }, (_, start) => fits(start, 0)).some(Boolean);
}

/** @param {string} target @param {string} heard @returns {{score:number,diff:ReturnType<typeof diffWords>,verdict:'great'|'close'|'retry'}} */
export function gradeSpoken(target, heard) {
  const score = Math.round(similarity(target, heard) * 100);
  return { score, diff: diffWords(target, heard), verdict: score >= 90 ? 'great' : score >= 60 ? 'close' : 'retry' };
}

/** @param {string} answer @param {{patterns?:string[],models?:string[]}} options @returns {{patternUsed:boolean,closestModel:string|null,diff:ReturnType<typeof diffWords>,score:number,verdict:'great'|'retry'}} */
export function gradeComposition(answer, { patterns = [], models = [] } = {}) {
  const patternUsed = patterns.some(pattern => matchesPattern(answer, pattern));
  const closestModel = models.length ? models.reduce((best, model) => similarity(model, answer) > similarity(best, answer) ? model : best) : null;
  const score = closestModel === null ? 0 : Math.round(similarity(closestModel, answer) * 100);
  return { patternUsed, closestModel, diff: closestModel === null ? diffWords('', answer) : diffWords(closestModel, answer), score, verdict: patternUsed ? 'great' : 'retry' };
}
