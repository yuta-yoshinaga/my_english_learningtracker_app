import { button, node, screen } from './dom.js';

export function createResult({ part, count, good, again, streak, dueTomorrow, onAgain, onNextPart, onHome }) {
  const view = screen('今日の練習', 'result-screen');
  if (part) view.scroll.append(node('p', `パート${part.number} / ${part.total} が終わりました。`));
  view.scroll.append(node('p', `${count} 枚のカードを練習しました。`), node('p',
 `できた ${good} / まだ ${again}`), node('p', `連続 ${streak} 日`), node('p',
    `明日までの復習 ${dueTomorrow} 枚`));
  if (part?.next) view.bottom.append(button('次のパートへ', onNextPart, 'primary'), button('ホームへ', onHome, 'secondary'));
  else if (part) view.bottom.append(button('ホームへ', onHome, 'primary'));
  else view.bottom.append(button('もう一回', onAgain, 'primary'), button('ホームへ', onHome, 'secondary'));
  return { element: view.element, dispose() {} };
}
