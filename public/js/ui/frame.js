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
