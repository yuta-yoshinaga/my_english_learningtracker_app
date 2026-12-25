import { ALL_CARDS, UNITS } from '../content/index.js';
import { createState, localDay, summary } from '../core/progress.js';
import { buildExtraSession, buildSession } from '../core/session.js';
import { parseGoal, shouldRemindBackup, updateSettings } from '../core/view-model.js';
import { createHome } from './home.js';
import { createUnit } from './unit.js';
import { createSettings } from './settings.js';
import { createResult } from './result.js';
import { node } from './dom.js';

export function createAppScreens({ store, show, showNotice, go, start, results, playback, refreshSettings }) {
  const home = () => {
    const state = store.get();
    const today = localDay(new Date());
    const totals = summary(state, ALL_CARDS.map(card => card.id), today);
    totals.reviewedIds = ALL_CARDS.filter(card => state.cards[card.id]).map(card => card.id);
    const reviews = Object.values(state.days).reduce((sum, day) => sum + day.reviews, 0);
    show(createHome({ units: UNITS, summary: totals, goal: parseGoal(state.settings.dailyGoal),
      backupReminder: shouldRemindBackup(reviews, store.lastExportedAt()),
      onSettings: () => go('/settings'),
      onStart: () => start(buildSession({ cards: ALL_CARDS, state, today, size: 10, rng: Math.random })),
      onUnit: id => go(`/unit/${id}`)
    }));
  };
  const unit = data => show(createUnit({ unit: data,
    onStart: () => start(data.cards.map(card => card.id)),
    onSpeak: text => playback.speak(text, { rate: store.get().settings.rate })
  }));
  const result = () => {
    const state = store.get();
    const today = localDay(new Date());
    const totals = summary(state, ALL_CARDS.map(card => card.id), today);
    const onAgain = () => {
      const current = store.get();
      const ids = buildSession({ cards: ALL_CARDS, state: current, today, size: 10, rng: Math.random });
      start(ids.length ? ids : buildExtraSession(ALL_CARDS, current, 10));
    };
    show(createResult({ count: Object.values(results()).reduce((sum, value) => sum + value, 0),
      good: results().good + results().easy, again: results().again, streak: totals.streak,
      dueTomorrow: ALL_CARDS.filter(card => state.cards[card.id]?.dueDay === localDay(new Date(Date.now() + 86400000))).length,
      onAgain, onHome: () => go('/')
    }));
  };
  const exportData = () => {
    const blobUrl = URL.createObjectURL(new Blob([store.export()], { type: 'application/json' }));
    const link = node('a', undefined, { href: blobUrl, download: 'english-practice-backup.json' });
    link.click();
    store.markExported(Date.now());
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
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
    const imported = json === null ? { ok: false } : store.replace(json);
    showNotice(imported.ok ? 'バックアップを読み込みました。' : '読み込めませんでした。JSONを確認してください。');
    if (imported.ok) refreshSettings(true);
  };
  const settings = force => {
    if (!force) return;
    const state = store.get();
    show(createSettings({ state,
      onSave: value => store.save(updateSettings(store.get(), value)),
      onExport: exportData, onCopy: copyData, onImport: importData,
      onReset: () => {
        if (confirm('進捗をリセットしますか？')) store.save(createState());
        refreshSettings(true);
      },
      onHome: () => go('/')
    }));
  };
  return { home, unit, result, settings };
}
