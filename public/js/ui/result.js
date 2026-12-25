import { button, node, screen } from './dom.js';

export function createResult({ count, good, again, streak, dueTomorrow, onAgain, onHome }) {
  const view = screen('今日の練習', 'result-screen');
  view.scroll.append(node('p', `${count} 枚のカードを練習しました。`), node('p',
 `できた ${good} / まだ ${again}`), node('p', `連続 ${streak} 日`), node('p',
    `明日までの復習 ${dueTomorrow} 枚`));
  view.bottom.append(button('もう一回', onAgain, 'primary'), button('ホームへ', onHome, 'secondary'));
  return { element: view.element, dispose() {} };
}
