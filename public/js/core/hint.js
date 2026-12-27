import { highlightPatternWords } from './view-model.js';

export function hintParts(sentence, pattern, level) {
  const source = String(sentence ?? '');
  const words = [...source.matchAll(/[A-Za-z0-9]+(?:['’][A-Za-z0-9]+)*/g)];
  const highlighted = highlightPatternWords(source, pattern);
  const parts = [];
  const appendText = value => {
    if (!value) return;
    if (typeof parts.at(-1) === 'string') parts[parts.length - 1] += value;
    else parts.push(value);
  };
  let cursor = 0;
  for (const [index, match] of words.entries()) {
    appendText(source.slice(cursor, match.index));
    const word = match[0];
    const letters = word.match(/[A-Za-z0-9]/g) ?? [];
    if (highlighted[index]?.highlighted) appendText(word);
    else {
      if (Number(level) >= 2 && letters.length) appendText(letters[0]);
      const hidden = letters.length - (Number(level) >= 2 && letters.length ? 1 : 0);
      if (hidden > 0) parts.push({ gap: hidden });
    }
    cursor = match.index + word.length;
  }
  appendText(source.slice(cursor));
  return parts;
}
