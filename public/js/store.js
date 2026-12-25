import { createState, importState, exportState } from './core/progress.js';
const KEY = 'english-tracker-state-v1', BACKUP = 'english-tracker-corrupt-backup-v1';
export function createStore(storage = globalThis.localStorage, onWarning = () => {}) {
  let memory = createState();
  const read = key => { try { return storage?.getItem(key); } catch { onWarning('保存領域を利用できません。現在の変更はこの画面を閉じると失われる可能性があります。'); return null; } };
  const saved = read(KEY);
  if (saved !== null) { const parsed = importState(saved); if (parsed.ok) memory = parsed.state; else { try { storage?.setItem(BACKUP, saved); } catch {} onWarning('保存データが読めないため、新しい状態で始めます。壊れたデータはバックアップしました。'); } }
  const save = state => { memory = state; try { storage?.setItem(KEY, exportState(state)); } catch { onWarning('保存領域を利用できません。現在の変更はこの画面を閉じると失われる可能性があります。'); } };
  return { get: () => memory, save, replace(json) { const parsed = importState(json); if (!parsed.ok) return parsed; save(parsed.state); return parsed; }, export: () => exportState(memory) };
}
