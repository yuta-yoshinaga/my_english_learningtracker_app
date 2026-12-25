import { button, node, screen } from './dom.js';
import { renderFrame } from './frame.js';

export function createHome({ units, summary, goal, backupReminder, onSettings, onStart, onUnit }) {
  const view = screen('英語スピーキング練習', 'home');
  const lead = node('p', `今日 ${summary.todayReviews} / ${goal}`);
  lead.className = 'goal-line';
  const progress = node('progress', undefined, { max: goal, value: Math.min(summary.todayReviews, goal), 'aria-label': '今日の練習' });
  const streak = node('p', `連続 ${summary.streak} 日`);
  streak.className = 'muted';
  const top = node('div');
  top.className = 'top-row';
  top.append(view.heading, button('設定', onSettings, 'text-button'));
  view.element.prepend(top);
  view.element.append(lead, progress, streak);
  if (backupReminder) {
    const reminder = node('p', 'バックアップをおすすめします。設定から保存できます。');
    reminder.className = 'backup-reminder';
    view.element.append(reminder);
  }
  const list = node('ol');
  list.className = 'unit-list';
  for (const [index, unit] of units.entries()) {
    const item = node('li');
    const link = button('', () => onUnit(unit.id), 'unit-link');
    const count = node('span', String(index + 1));
    count.className = 'unit-number';
    const details = node('span');
    details.className = 'unit-details';
    details.append(node('strong', unit.titleJa), renderFrame(unit.frames[0].en), node('small', `${unit.cards.filter(card => summary.reviewedIds.includes(card.id)).length}/${unit.cards.length}`));
    link.append(count, details);
    item.append(link);
    list.append(item);
  }
  view.element.append(list);
  const bottom = node('nav');
  bottom.className = 'bottom-zone';
  bottom.append(button('今日のレッスンを始める', onStart, 'primary')); 
  view.element.append(bottom);
  return { element: view.element, dispose() {} };
}
