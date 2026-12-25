import { tokenize, diffWords, similarity } from './text.js';

/** @param {string} text @param {string} pattern @returns {boolean} */
export function matchesPattern(text, pattern) {
  return matchPatternPositions(text, pattern) !== null;
}

export function matchPatternPositions(text, pattern) {
  if (typeof text !== 'string' || typeof pattern !== 'string') return null;
  const words = tokenize(text);
  const parts = pattern.toLowerCase().replace(/[‘’]/g, "'").match(/\*er|\*|[a-z0-9]+(?:'[a-z0-9]+)*/g) ?? [];
  const expanded = parts.flatMap(part => part === '*' || part === '*er' ? [part] : tokenize(part));
  if (!words.length || !expanded.length) return null;
  const fits = (wi, pi) => {
    if (pi === expanded.length) return [];
    const part = expanded[pi];
    if (part === '*') {
      const minimum = pi === expanded.length - 1 ? 0 : 1;
      for (let count = minimum; wi + count <= words.length; count++) {
        const tail = fits(wi + count, pi + 1);
        if (tail !== null) return tail;
      }
      return null;
    }
    if (part === '*er') {
      if (wi < words.length && words[wi].endsWith('er') && words[wi].length >= 4) {
        const tail = fits(wi + 1, pi + 1);
        return tail === null ? null : tail;
      }
      return null;
    }
    if (wi >= words.length || words[wi] !== part) return null;
    const tail = fits(wi + 1, pi + 1);
    return tail === null ? null : [wi, ...tail];
  };
  for (let start = 0; start < words.length; start++) {
    const result = fits(start, 0);
    if (result !== null) return result;
  }
  return null;
}

export function acceptedPatterns(card, unit) {
  const clean = value => String(value).replace(/[‘’]/g, "'").replace(/___|\.\.\./g, '*')
    .replace(/[^a-zA-Z0-9*' ]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
  const cardPatterns = (card.patterns ?? []).map(clean).filter(Boolean);
  const derivedPatterns = [...(unit.frames ?? []).map(frame => frame.en), ...(card.starters ?? [])]
    .map(clean).filter(Boolean)
    .filter(pattern => pattern.split(/\s+/).filter(word => word !== '*' && word !== '*er').length >= 2);
  return [...new Set([...cardPatterns, ...derivedPatterns])];
}

/** @param {string} target @param {string} heard @returns {{score:number,
  diff:ReturnType<typeof diffWords>,verdict:'great'|'close'|'retry'}} */
export function gradeSpoken(target, heard) {
  const score = Math.round(similarity(target, heard) * 100);
  return { score, diff: diffWords(target, heard), verdict: score >= 90 ? 'great' : score >= 60 ? 'close' : 'retry' };
}

/** @param {string} answer @param {{patterns?:string[],models?:string[]}} options @returns {{patternUsed:boolean,
closestModel:string|null,diff:ReturnType<typeof diffWords>,score:number,
  verdict:'great'|'retry'}} */
export function gradeComposition(answer, { patterns = [], models = [] } = {}) {
  const patternUsed = patterns.some(pattern => matchesPattern(answer, pattern));
  const closestModel = models.length ? models.reduce((best, model) => similarity(model,
    answer) > similarity(best, answer) ? model : best) : null;
  const score = closestModel === null ? 0 : Math.round(similarity(closestModel, answer) * 100);
  return { patternUsed, closestModel, diff: closestModel === null ? diffWords('',
    answer) : diffWords(closestModel, answer), score, verdict: patternUsed ? 'great' : 'retry' };
}
