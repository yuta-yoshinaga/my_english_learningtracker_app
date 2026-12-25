import { node } from './dom.js';
import { splitFrame } from '../core/view-model.js';

export function renderFrame(frame, pattern = '') {
  const element = node('p');
  element.className = 'frame';
  element.lang = 'en';
  const literals = String(pattern).toLowerCase().replace(/[‘’]/g, "'").match(/[a-z0-9]+(?:'[a-z0-9]+)*/g) ?? [];
  for (const part of splitFrame(frame)) {
    const tokens = part.text.match(/[A-Za-z0-9]+(?:['’][A-Za-z0-9]+)*|\s+|[^\sA-Za-z0-9]+/g) ?? [];
    for (const token of tokens) {
      if (/^[A-Za-z0-9]/.test(token) && literals.includes(token.toLowerCase().replace(/[’]/g, "'"))) {
        element.append(node('mark', token));
      } else {
        element.append(document.createTextNode(token));
      }
    }
    if (part.gapAfter) {
      const gap = node('span', '', { 'aria-label': '空欄' });
      gap.className = 'slot';
      element.append(gap);
    }
  }
  return element;
}
