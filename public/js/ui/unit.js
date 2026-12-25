import { button, node, screen } from './dom.js';
import { renderFrame } from './frame.js';

export function createUnit({ unit, onStart, onSpeak }) {
  const view = screen(unit.titleJa, 'unit-screen');
  view.scroll.append(node('p', unit.goalJa));
  const tip = node('aside', unit.tipJa);
  tip.className = 'tip';
  view.scroll.append(tip);
  for (const frame of unit.frames) {
    const japanese = renderFrame(frame.ja, '', 'ja');
    view.scroll.append(renderFrame(frame.en), japanese);
  }
  const heading = node('h2', 'フレーズ');
  view.scroll.append(heading);
  for (const card of unit.cards) {
    if (card.kind !== 'phrase') continue;
    const row = node('div');
    row.className = 'phrase-row';
    const phrase = node('span', card.en);
    phrase.lang = 'en';
    row.append(phrase, button('聞く', () => onSpeak(card.en), 'text-button'));
    view.scroll.append(row);
  }
  view.bottom.append(button('このユニットを練習', onStart, 'primary'));
  return { element: view.element, dispose() {} };
}
