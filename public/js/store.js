import { createState, importState, exportState } from './core/progress.js';

const KEY = 'english-tracker-state-v1';
const BACKUP = 'english-tracker-corrupt-backup-v1';
const EXPORTED_AT = 'english-tracker-last-export-v1';
const STORAGE_WARNING = '保存領域を利用できません。現在の変更はこの画面を閉じると失われる可能性があります。';

/** Create a persistence adapter with guarded storage access. */
export function createStore({ getStorage = () => globalThis.localStorage, onWarning = () => {}, onRecovery = () => {} } = {}) {
  let memory = createState();
  let dirty = false;
  const storage = () => {
    try {
      return getStorage();
    } catch {
      onWarning(STORAGE_WARNING);
      return null;
    }
  };
  const initialStorage = storage();
  let saved = null;
  try {
    saved = initialStorage?.getItem(KEY) ?? null;
  } catch {
    onWarning(STORAGE_WARNING);
  }
  if (saved !== null) {
    const parsed = importState(saved);
    if (parsed.ok) {
      memory = clone(parsed.state);
    } else {
      let backedUp = false;
      try {
        initialStorage?.setItem(BACKUP, saved);
        backedUp = Boolean(initialStorage);
      } catch {}
      onWarning(backedUp
        ? '保存データが読めないため、新しい状態で始めます。壊れたデータをバックアップしました。'
        : '保存データが読めないため、新しい状態で始めます。壊れたデータはバックアップできませんでした。');
    }
  }
  const get = () => clone(memory);
  const save = state => {
    memory = clone(state);
    try {
      const target = storage();
      if (!target) {
        dirty = true;
        return false;
      }
      target.setItem(KEY, exportState(memory));
      dirty = false;
      try { onRecovery(); } catch {}
      return true;
    } catch {
      dirty = true;
      onWarning(STORAGE_WARNING);
      return false;
    }
  };
  const refresh = () => {
    if (dirty) return get();
    try {
      const raw = storage()?.getItem(KEY);
      if (raw !== null && raw !== undefined) {
        const parsed = importState(raw);
        if (parsed.ok) memory = clone(parsed.state);
      }
    } catch { onWarning(STORAGE_WARNING); }
    return get();
  };
  const update = fn => {
    let latest = memory;
    try {
      if (!dirty) {
        const raw = storage()?.getItem(KEY);
        if (raw !== null && raw !== undefined) {
          const parsed = importState(raw);
          if (parsed.ok) latest = parsed.state;
        }
      }
    } catch { onWarning(STORAGE_WARNING); }
    const next = fn(clone(latest));
    return save(next);
  };
  const replace = json => {
    const parsed = importState(json);
    if (!parsed.ok) {
      return parsed;
    }
    const persisted = save(parsed.state);
    return { ...parsed, saved: persisted };
  };
  const exportData = () => exportState(memory);
  const markExported = milliseconds => {
    if (!Number.isFinite(milliseconds)) {
      return;
    }
    try {
      storage()?.setItem(EXPORTED_AT, String(milliseconds));
    } catch {
      onWarning(STORAGE_WARNING);
    }
  };
  const lastExportedAt = () => {
    try {
      const raw = storage()?.getItem(EXPORTED_AT);
      if (raw === null || raw === undefined || raw === '') {
        return null;
      }
      const value = Number(raw);
      return Number.isFinite(value) ? value : null;
    } catch {
      onWarning(STORAGE_WARNING);
      return null;
    }
  };
  return { get, save, replace, update, refresh, export: exportData, markExported, lastExportedAt };
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}
