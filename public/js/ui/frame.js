import { node } from './dom.js';
import { splitFrame } from '../core/view-model.js';
import { matchPatternPositions } from '../core/grade.js';
import { tokenize } from '../core/text.js';

export function renderFrame(frame, pattern = '', lang = 'en') {
  const element = node('p');
  element.className = 'frame';
  element.lang = lang;
  const positions = matchPatternPositions(String(frame), String(pattern)) ?? [];
  let wordIndex = 0;
  for (const part of splitFrame(frame)) {
    const tokens = part.text.match(/[A-Za-z0-9]+(?:['’][A-Za-z0-9]+)*|\s+|[^\sA-Za-z0-9]+/g) ?? [];
    for (const token of tokens) {
      const words = /^[A-Za-z0-9]/.test(token) ? tokenize(token).length : 0;
      const highlighted = positions.some(position => position >= wordIndex && position < wordIndex + words);
      if (words && highlighted) {
        element.append(node('mark', token));
      } else {
        element.append(document.createTextNode(token));
      }
      wordIndex += words;
    }
    if (part.gapAfter) {
      const gap = node('span', '', { 'aria-label': '空欄' });
      gap.className = 'slot';
      element.append(gap);
    }
  }
  return element;
}

export function renderHint(parts) {
  const element = node('p');
  element.className = 'frame';
  element.lang = 'en';
  let word = [];
  const flushWord = () => {
    if (!word.length) return;
    const wrapped = node('span');
    wrapped.className = 'hint-word';
    wrapped.append(...word);
    element.append(wrapped);
    word = [];
  };
  for (const part of parts) {
    if (typeof part === 'string') {
      for (const token of part.match(/\s+|[^\s]+/g) ?? []) {
        if (/^\s+$/.test(token)) {
          flushWord();
          element.append(document.createTextNode(token));
        } else word.push(document.createTextNode(token));
      }
    }
    else if (part && Number.isInteger(part.gap) && part.gap > 0) {
      const gap = node('span', '', { 'aria-label': '空欄' });
      gap.className = `slot hint-gap hint-gap-${part.gap <= 2 ? 'short' : part.gap <= 5 ? 'medium' : 'long'}`;
      word.push(gap);
    }
  }
  flushWord();
  return element;
}
