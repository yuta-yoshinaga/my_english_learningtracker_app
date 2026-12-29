import { ALL_CARDS, UNITS } from '../content/index.js';
import { createState, localDay, summary } from '../core/progress.js';
import { buildExtraSession, buildSession } from '../core/session.js';
import { parseGoal, shouldRemindBackup, updateSettings } from '../core/view-model.js';
import { createHome } from './home.js';
import { createUnit } from './unit.js';
import { createSettings } from './settings.js';
import { createResult } from './result.js';
import { node } from './dom.js';
import { getSpeechDiagnostics } from '../speech/diagnostics.js';
import { splitUnit } from '../core/unit-parts.js';

const DAILY_SESSION_SIZE = 5;

export function createAppScreens({ store, show, showNotice, go, start, results, playback, refreshSettings }) {
  let recentDailyIds = [];
  const startDaily = () => {
    const state = store.get();
    const ids = buildSession({ cards: ALL_CARDS, state, today: localDay(new Date()), size: DAILY_SESSION_SIZE, rng: Math.random });
    const sessionIds = ids.length ? ids : buildExtraSession(ALL_CARDS, state, DAILY_SESSION_SIZE, recentDailyIds);
    recentDailyIds = sessionIds;
    start(sessionIds);
  };
  const home = () => {
    const state = store.get();
    const today = localDay(new Date());
    const totals = summary(state, ALL_CARDS.map(card => card.id), today);
    totals.reviewedIds = ALL_CARDS.filter(card => state.cards[card.id]).map(card => card.id);
    const reviews = Object.values(state.days).reduce((sum, day) => sum + day.reviews, 0);
    show(createHome({ units: UNITS, summary: totals, goal: parseGoal(state.settings.dailyGoal),
      backupReminder: shouldRemindBackup(reviews, store.lastExportedAt()),
      onSettings: () => go('/settings'),
      onStart: startDaily,
      onUnit: id => go(`/unit/${id}`)
    }));
  };
  const unit = data => {
    const parts = splitUnit(data.cards);
    const state = store.get();
    const reviewedIds = data.cards.filter(card => state.cards[card.id]).map(card => card.id);
    show(createUnit({ unit: data, reviewedIds,
      onStart: part => start((part ?? data).cards.map(card => card.id),
        part && { unitId: data.id, number: part.number, total: parts.length }),
      onSpeak: text => playback.speak(text, { rate: store.get().settings.rate }),
      onHome: () => go('/')
    }));
  };
  const result = part => {
    const state = store.get();
    const today = localDay(new Date());
    const totals = summary(state, ALL_CARDS.map(card => card.id), today);
    const tomorrowDate = new Date();
    tomorrowDate.setDate(tomorrowDate.getDate() + 1);
    const tomorrow = localDay(tomorrowDate);
    const partData = part && (() => {
      const unitData = UNITS.find(item => item.id === part.unitId);
      const parts = unitData ? splitUnit(unitData.cards) : [];
      return { ...part, next: parts.find(item => item.number === part.number + 1) };
    })();
    show(createResult({ part: partData,
      count: results().uniqueCards ?? Object.values(results()).reduce((sum, value) => sum + value, 0),
      good: results().good + results().easy, again: results().again, streak: totals.streak,
      dueTomorrow: ALL_CARDS.filter(card => {
        const dueDay = state.cards[card.id]?.dueDay;
        return dueDay && dueDay <= tomorrow;
      }).length,
      onAgain: startDaily, onNextPart: partData?.next ? () => {
        start(partData.next.cards.map(card => card.id), { ...part, number: partData.next.number });
      } : undefined,
      onHome: () => go('/')
    }));
  };
  const exportData = async () => {
    const data = store.export();
    const file = new File([data], 'english-practice-backup.json', { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: '英語練習のバックアップ' });
        store.markExported(Date.now());
        showNotice('バックアップを書き出しました。');
      } catch (error) {
        if (error?.name !== 'AbortError') showNotice('バックアップを書き出せませんでした。');
      }
      return;
    }
    const blobUrl = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
    const link = node('a', undefined, { href: blobUrl, download: 'english-practice-backup.json' });
    link.click();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
    if (confirm('バックアップファイルを保存しましたか？')) store.markExported(Date.now());
  };
  const copyData = async fallback => {
    try {
      await navigator.clipboard.writeText(store.export());
      store.markExported(Date.now());
      showNotice('データをコピーしました。');
    } catch {
      fallback.hidden = false;
      fallback.value = store.export();
      fallback.focus();
      fallback.select();
    }
  };
  const importData = json => {
    const imported = json === null ? { ok: false, saved: false } : store.replace(json);
    if (!imported.ok) showNotice('読み込めませんでした。JSONを確認してください。');
    else if (!imported.saved) showNotice('読み込みましたが、この端末には保存できませんでした。');
    else {
      if (imported.saved) showNotice('バックアップを読み込みました。');
      refreshSettings(true);
    }
  };
  const copyDiagnostics = async fallback => {
    const data = JSON.stringify(getSpeechDiagnostics(navigator.userAgent), null, 2);
    try { await navigator.clipboard.writeText(data); showNotice('音声の診断情報をコピーしました。'); }
    catch { fallback.hidden = false; fallback.value = data; fallback.focus(); fallback.select(); }
  };
  const settings = force => {
    if (!force) return;
    const state = store.get();
    show(createSettings({ state,
      onSave: value => store.update(latest => updateSettings(latest, value)),
      onExport: exportData, onCopy: copyData, onCopyDiagnostics: copyDiagnostics, onImport: importData,
      onReset: () => {
        if (confirm('進捗をリセットしますか？')) store.update(() => createState());
        refreshSettings(true);
      },
      onHome: () => go('/')
    }));
  };
  return { home, unit, result, settings };
}
