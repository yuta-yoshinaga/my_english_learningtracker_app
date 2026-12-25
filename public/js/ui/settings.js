import { button, node, screen } from './dom.js';
import { parseGoal } from '../core/view-model.js';
import { APP_VERSION } from '../version.js';

export function createSettings({ state, onSave, onExport, onCopy, onCopyDiagnostics = () => {}, onImport, onReset, onHome }) {
  const view = screen('設定', 'settings-screen');
  const rateLabel = node('label', '音声の速さ');
  const rate = node('input', undefined, { type: 'range', min: '0.5', max: '1.5', step: '0.1', value: state.settings.rate });
  rateLabel.append(rate);
  const goalLabel = node('label', '一日の目標');
  const goal = node('input', undefined, { type: 'number', min: '1', max: '100', step: '1', value: parseGoal(state.settings.dailyGoal) });
  goalLabel.append(goal);
  rate.addEventListener('change', () => onSave({ rate: Number(rate.value) }));
  goal.addEventListener('change', () => onSave({ dailyGoal: parseGoal(goal.value, state.settings.dailyGoal) }));

  const dataHeading = node('h2', 'データ');
  const retention = node('p', 'Safariは7日間開かれていないサイトのデータを削除することがあります。長い休みの前にバックアップを書き出してください。');
  retention.className = 'muted';
  const fileLabel = node('label', 'バックアップファイルを読み込む');
  const file = node('input', undefined, { type: 'file', accept: 'application/json' });
  fileLabel.append(file);
  const copyFallback = node('textarea', undefined, { 'aria-label': 'コピーするデータ', readonly: 'readonly' });
  copyFallback.hidden = true;
  const pasteLabel = node('label', 'コピーしたデータを貼り付けて読み込む');
  const pasted = node('textarea', undefined, {
    'aria-label': '貼り付けたバックアップデータ', autocapitalize: 'off',
    autocomplete: 'off', spellcheck: 'false'
  });
  pasted.rows = 5;
  pasteLabel.append(pasted);
  const importPaste = button('貼り付けたデータを読み込む', async () => {
    if (!globalThis.confirm('現在の進捗を置き換えますか？')) return;
    await onImport(pasted.value);
  });
  file.addEventListener('change', async () => {
    const picked = file.files?.[0];
    if (!picked || !globalThis.confirm('現在の進捗を置き換えますか？')) return;
    try { await onImport(await picked.text()); }
    catch { await onImport(null); }
  });
  const dataActions = node('div');
  dataActions.className = 'settings-actions';
  dataActions.append(button('データを書き出す', onExport),
    button('データをコピー', () => onCopy(copyFallback)),
    button('音声の診断情報をコピー', () => onCopyDiagnostics(copyFallback)),
    button('進捗をリセット', onReset, 'error-button'));
  const diagnosticsNote = node('p', '診断情報には話した言葉は含まれません。', { class: 'muted' });
  view.scroll.append(rateLabel, goalLabel, dataHeading, retention, diagnosticsNote, fileLabel,
    pasteLabel, importPaste, copyFallback, dataActions);
  view.bottom.append(button('ホームへ', onHome));
  view.scroll.append(node('p', APP_VERSION, { class: 'muted settings-version' }));
  return { element: view.element, dispose() {} };
}
