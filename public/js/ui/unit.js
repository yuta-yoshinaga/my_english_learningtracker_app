import { button, node, screen } from './dom.js';
import { renderFrame } from './frame.js';
import { splitUnit, nextPart } from '../core/unit-parts.js';

export function createUnit({ unit, reviewedIds, onStart, onSpeak, onHome }) {
  const view = screen(unit.titleJa, 'unit-screen');
  const top = node('div');
  top.className = 'top-row';
  top.append(view.heading, button('ホームへ', onHome, 'text-button'));
  view.header.replaceChildren(top);
  view.scroll.append(node('p', unit.goalJa));
  const tip = node('aside', unit.tipJa);
  tip.className = 'tip';
  view.scroll.append(tip);
  for (const frame of unit.frames) {
    const japanese = renderFrame(frame.ja, '', 'ja');
    view.scroll.append(renderFrame(frame.en), japanese);
  }
  const parts = splitUnit(unit.cards);
  const next = nextPart(parts, reviewedIds);
  for (const part of parts) {
    const section = node('section');
    section.className = 'unit-part';
    section.append(node('h2', `パート${part.number} ${part.kind === 'phrase' ? 'フレーズ' : '質問'}`));
    const reviewed = part.cards.filter(card => reviewedIds.includes(card.id)).length;
    section.append(node('p', `${reviewed}/${part.cards.length}`, { class: 'muted' }));
    if (part.kind === 'phrase') {
      for (const card of part.cards) {
        const row = node('div');
        row.className = 'phrase-row';
        // The English stays hidden here as well; it is the answer of the card.
        const phrase = node('span', card.ja);
        phrase.lang = 'ja';
        row.append(phrase, button('聞く', () => onSpeak(card.en), 'text-button'));
        section.append(row);
      }
    }
    section.append(button('始める', () => onStart(part), 'secondary'));
    section.lastElementChild.setAttribute('aria-label', `パート${part.number}を始める`);
    view.scroll.append(section);
  }
  view.bottom.append(button(`パート${next.number}を始める`, () => onStart(next), 'primary'),
    button('全部通して練習', () => onStart(null), 'secondary'));
  return { element: view.element, dispose() {} };
}
