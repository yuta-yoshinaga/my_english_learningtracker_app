import { button, node, screen } from './dom.js';
import { nextIntervalCaption } from '../core/view-model.js';

export function createSession({ position, onClose, onRate }) {
  const view = screen('練習', 'session-shell');
  const header = node('header');
  header.className = 'session-header';
  const progress = node('progress', undefined, { max: position.total || 1, value: position.index || 0, 'aria-label': 'セッションの進み具合' });
  header.append(button('やめる', onClose, 'text-button'), progress, node('span', `${position.index} / ${position.total}`));
  view.element.prepend(header);
  return {
    element: view.element,
    ratings(box) {
      const row = node('div');
      row.className = 'rating-row';
      for (const [rating, label] of [['again', 'まだ'], ['good', 'できた'], ['easy', '余裕']]) {
        const control = button('', () => onRate(rating), 'rating-button');
        control.append(node('strong', label), node('small', nextIntervalCaption(rating, box)));
        row.append(control);
      }
      return row;
    },
    dispose() {}
  };
}
