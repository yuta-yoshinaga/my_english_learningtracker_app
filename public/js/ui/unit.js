import { button, node, screen } from './dom.js';
import { renderFrame } from './frame.js';

export function createUnit({ unit, onStart, onSpeak }) {
  const view = screen(unit.titleJa, 'unit-screen');
  view.element.append(node('p', unit.goalJa));
  const tip = node('aside', unit.tipJa);
  tip.className = 'tip';
  view.element.append(tip);
  for (const frame of unit.frames) {
    view.element.append(renderFrame(frame.en), node('p', frame.ja));
  }
  const heading = node('h2', 'フレーズ');
  view.element.append(heading);
  for (const card of unit.cards) {
    if (card.kind !== 'phrase') continue;
    const row = node('div');
    row.className = 'phrase-row';
    row.append(node('span', card.en), button('聞く', () => onSpeak(card.en), 'text-button'));
    view.element.append(row);
  }
  const bottom = node('nav');
  bottom.className = 'bottom-zone';
  bottom.append(button('このユニットを練習', onStart, 'primary'));
  view.element.append(bottom);
  return { element: view.element, dispose() {} };
}
