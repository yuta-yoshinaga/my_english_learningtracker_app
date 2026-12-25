import { button, node, screen } from './dom.js';
import { parseGoal } from '../core/view-model.js';

export function createSettings({ state, onSave, onExport, onImport, onReset, onHome }) {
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
  rate.addEventListener('change', () => onSave({ ...state, settings: { ...state.settings, rate: Number(rate.value) } }));
  goal.addEventListener('change', () => onSave({ ...state, settings: { ...state.settings, dailyGoal: parseGoal(goal.value, state.settings.dailyGoal) } }));
  file.addEventListener('change', async () => { const picked = file.files?.[0]; if (picked) onImport(await picked.text()); });
  const actions = node('nav');
  actions.className = 'settings-actions';
  actions.append(button('データを書き出す', onExport), button('進捗をリセット', onReset), button('ホームへ', onHome));
  view.element.append(rateLabel, goalLabel, fileLabel, actions);
  return { element: view.element, dispose() {} };
}
