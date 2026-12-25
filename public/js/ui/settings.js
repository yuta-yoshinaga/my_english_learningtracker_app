import { button, node, screen } from './dom.js';
import { parseGoal } from '../core/view-model.js';

export function createSettings({ state, onSave, onExport, onCopy, onImport, onReset, onHome }) {
  const view = screen('設定', 'settings-screen');
  const rateLabel = node('label', '音声の速さ');
  const rate = node('input', undefined, { type: 'range', min: '0.5', max: '1.5', step: '0.1', value: state.settings.rate });
  rateLabel.append(rate);
  const goalLabel = node('label', '一日の目標');
  const goal = node('input', undefined, { type: 'number', min: '1', max: '100', step: '1', value: parseGoal(state.settings.dailyGoal) });
  goalLabel.append(goal);
  const fileLabel = node('label', 'バックアップを読み込む');
  const file = node('input', undefined, { type: 'file', accept: 'application/json' });
  fileLabel.append(file);
  rate.addEventListener('change', () => onSave({ rate: Number(rate.value) }));
  goal.addEventListener('change', () => onSave({ dailyGoal: parseGoal(goal.value, state.settings.dailyGoal) }));
  file.addEventListener('change', async () => {
    const picked = file.files?.[0];
    if (!picked || !globalThis.confirm('現在の進捗を置き換えますか？')) return;
    try { await onImport(await picked.text()); }
    catch { onImport(null); }
  });
  const copyFallback = node('textarea', undefined, { 'aria-label': 'コピーするデータ', readonly: 'readonly' });
  copyFallback.hidden = true;
  const copyButton = button('データをコピー', () => onCopy(copyFallback));
  view.scroll.append(rateLabel, goalLabel, fileLabel, copyFallback);
  view.bottom.classList.add('settings-actions');
  view.bottom.append(button('データを書き出す', onExport), copyButton, button('進捗をリセット', onReset), button('ホームへ', onHome));
  return { element: view.element, dispose() {} };
}
