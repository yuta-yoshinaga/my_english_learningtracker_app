import { ALL_CARDS, UNITS, findCard } from './content/index.js';
import { createState, localDay, review, summary } from './core/progress.js';
import { buildSession } from './core/session.js';
import { createSessionFlow } from './core/session-flow.js';
import { gradeComposition } from './core/grade.js';
import { createStore } from './store.js';
import { createRecognizer } from './speech/recognizer.js';
import { createSpeaker } from './speech/speaker.js';
import { createRecorder } from './speech/recorder.js';
import { parseGoal, shouldRemindBackup } from './core/view-model.js';
import { createHome } from './ui/home.js';
import { createUnit } from './ui/unit.js';
import { createSettings } from './ui/settings.js';
import { createPhraseCard } from './ui/phrase-card.js';
import { createTalkCard } from './ui/talk-card.js';
import { createSession } from './ui/session.js';
import { createResult } from './ui/result.js';
import { createSpeechPanel } from './ui/speech-panel.js';
import { button, node } from './ui/dom.js';

const app = document.querySelector('#app');
const notice = document.querySelector('#notice');
const store = createStore({ getStorage: () => globalThis.localStorage, onWarning: showNotice });
const speaker = createSpeaker({ synthesis: globalThis.speechSynthesis, Utterance: globalThis.SpeechSynthesisUtterance, setTimeout, clearTimeout });
const recognizer = createRecognizer({ Recognition: globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition, setTimeout, clearTimeout });
const recorder = createRecorder({ mediaDevices: navigator.mediaDevices, MediaRecorder: globalThis.MediaRecorder, URL, Blob });
let flow = null;
let currentScreen = null;
let activeCard = null;
let spoken = false;
let sessionResults = { again: 0, good: 0, easy: 0 };
let renderedHash = '';

function showNotice(message) { notice.textContent = message; notice.hidden = false; }
function dispose() { currentScreen?.dispose?.(); currentScreen = null; speaker.cancel(); }
function go(path) { if (location.hash === `#${path}`) render(); else location.hash = path; }
function show(screen) { dispose(); currentScreen = screen; app.replaceChildren(screen.element); screen.element.querySelector('h1')?.focus(); }
function rate(rating) {
  if (!flow || !activeCard || !flow.rate(rating, activeCard.id)) return;
  sessionResults = flow.results();
  store.save(review(store.get(), activeCard.id, rating, { now: new Date(), spoken }));
  spoken = false;
  if (flow.finished()) return go('/result');
  activeCard = findCard(flow.current());
  renderCard();
}
function start(ids) {
  if (!ids.length) return go('/');
  flow = createSessionFlow(ids);
  sessionResults = { again: 0, good: 0, easy: 0 };
  activeCard = findCard(flow.current());
  if (!activeCard) return go('/');
  go('/session');
}
function renderHome() {
  const state = store.get();
  const today = localDay(new Date());
  const totals = summary(state, ALL_CARDS.map(card => card.id), today);
  totals.reviewedIds = ALL_CARDS.filter(card => state.cards[card.id]).map(card => card.id);
  const reviewCount = Object.values(state.days).reduce((sum, day) => sum + day.reviews, 0);
  const screen = createHome({ units: UNITS, summary: totals, goal: parseGoal(state.settings.dailyGoal), backupReminder: shouldRemindBackup(reviewCount, store.lastExportedAt()), onSettings: () => go('/settings'), onStart: () => start(buildSession({ cards: ALL_CARDS, state, today, size: 10, rng: Math.random })), onUnit: id => go(`/unit/${id}`) });
  show(screen);
}
function renderUnit(unit) {
  show(createUnit({ unit, onStart: () => start(unit.cards.map(card => card.id)), onSpeak: text => speaker.speak(text, { rate: store.get().settings.rate }) }));
}
function renderCard() {
  if (!activeCard || !flow) return go('/');
  const state = store.get();
  const wrapper = createSession({ position: flow.position(), onClose: () => go('/'), onRate: rating => rate(rating) });
  const speechPanel = createSpeechPanel({ speaker, recognizer, recorder, rate: state.settings.rate, text: activeCard.kind === 'phrase' ? activeCard.en : activeCard.questionEn, showSample: activeCard.kind === 'phrase', onTranscript: transcript => { spoken = true; cardView.setTranscript(transcript); }, onRecorded: () => { spoken = true; cardView.showRatingsOnce?.(); } });
  let cardView;
  cardView = activeCard.kind === 'phrase'
    ? createPhraseCard({ card: activeCard, reviewed: Boolean(state.cards[activeCard.id]), onTranscript: () => { spoken = true; }, onSkipRate: () => wrapper.element.querySelector('.bottom-zone:last-child')?.replaceChildren(wrapper.ratings(state.cards[activeCard.id]?.box || 0)), onRate: () => wrapper.ratings(state.cards[activeCard.id]?.box || 0), speechPanel })
    : createTalkCard({ card: activeCard, onSpeak: text => speaker.speak(text, { rate: state.settings.rate }), speechPanel, onCheck: (answer, bottom) => { const result = gradeComposition(answer, activeCard); bottom.replaceChildren(node('p', result.patternUsed ? 'パターンを使えています。' : 'パターンを使って、もう一度伝えてみましょう。', { 'aria-live': 'polite' }), node('h2', 'お手本の答え')); for (const model of activeCard.models) bottom.append(node('p', model), button('お手本を聞く', () => speaker.speak(model, { rate: state.settings.rate }))); bottom.append(wrapper.ratings(state.cards[activeCard.id]?.box || 0)); } });
  wrapper.element.append(cardView.element);
  show({ element: wrapper.element, dispose() { cardView.dispose(); wrapper.dispose(); } });
}
function renderResult() {
  const state = store.get();
  const totals = summary(state, ALL_CARDS.map(card => card.id), localDay(new Date()));
  show(createResult({ count: Object.values(sessionResults).reduce((sum, value) => sum + value, 0), good: sessionResults.good + sessionResults.easy, again: sessionResults.again, streak: totals.streak, dueTomorrow: ALL_CARDS.filter(card => state.cards[card.id]?.dueDay === localDay(new Date(Date.now() + 86400000))).length, onAgain: () => start(ALL_CARDS.map(card => card.id)), onHome: () => go('/') }));
}
function renderSettings() {
  const state = store.get();
  show(createSettings({ state, onSave: value => store.save(value), onExport: exportData, onImport: importData, onReset: () => { if (confirm('進捗をリセットしますか？')) store.save(createState()); renderSettings(); }, onHome: () => go('/') }));
}
function exportData() {
  const blobUrl = URL.createObjectURL(new Blob([store.export()], { type: 'application/json' }));
  const link = node('a', undefined, { href: blobUrl, download: 'english-practice-backup.json' });
  link.click();
  store.markExported(Date.now());
  setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
}
function importData(json) {
  const imported = store.replace(json);
  showNotice(imported.ok ? 'バックアップを読み込みました。' : '読み込めませんでした。JSONを確認してください。');
  render();
}
function render() {
  if (renderedHash === location.hash && currentScreen) return;
  renderedHash = location.hash;
  const path = location.hash.slice(1) || '/';
  if (path === '/session') {
    if (!flow || !activeCard) return go('/');
    return renderCard();
  }
  dispose();
  if (path.startsWith('/unit/')) return renderUnit(UNITS.find(unit => unit.id === path.split('/')[2]) || UNITS[0]);
  if (path === '/settings') return renderSettings();
  if (path === '/result') return renderResult();
  renderHome();
}
window.addEventListener('hashchange', render);
render();
