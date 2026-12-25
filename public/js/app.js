import { ALL_CARDS, UNITS, findCard } from './content/index.js';
import { review } from './core/progress.js';
import { createSessionFlow } from './core/session-flow.js';
import { createStore } from './store.js';
import { createRecognizer } from './speech/recognizer.js';
import { createSpeaker, createSpeechPlayback } from './speech/speaker.js';
import { createRecorder } from './speech/recorder.js';
import { createSessionCard } from './ui/session.js';
import { createAppScreens } from './ui/app-screens.js';

const app = document.querySelector('#app');
const notice = document.querySelector('#notice');
const store = createStore({ getStorage: () => globalThis.localStorage, onWarning: showNotice });
const speaker = createSpeaker({ synthesis: globalThis.speechSynthesis,
  Utterance: globalThis.SpeechSynthesisUtterance, setTimeout, clearTimeout });
const recognizer = createRecognizer({ Recognition: globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition,
  setTimeout, clearTimeout });
const recorder = createRecorder({ mediaDevices: navigator.mediaDevices, MediaRecorder: globalThis.MediaRecorder, URL, Blob });
let flow = null;
let currentScreen = null;
let activeCard = null;
let activeSpeechPanel = null;
let spoken = false;
let sessionResults = { again: 0, good: 0, easy: 0 };
let renderedHash = '';
let storageWarningVisible = false;
const playback = createSpeechPlayback({ speaker, stopCapture: () => activeSpeechPanel?.cancelCapture() });

function showNotice(message) {
  const storageMessage = message.startsWith('保存領域') || message.startsWith('保存データ');
  const importStorageMessage = message.includes('この端末には保存できませんでした');
  if (storageWarningVisible && !storageMessage && !importStorageMessage) return;
  if (storageMessage) storageWarningVisible = true;
  notice.querySelector('span').textContent = message;
  notice.hidden = false;
}
function dispose() {
  currentScreen?.dispose?.();
  currentScreen = null;
  activeSpeechPanel = null;
  speaker.cancel();
}
function go(path) {
  if (location.hash === `#${path}`) render();
  else location.hash = path;
}
function show(screen) {
  dispose();
  currentScreen = screen;
  app.replaceChildren(screen.element);
  screen.element.querySelector('h1')?.focus();
}
function rate(rating) {
  if (!flow || !activeCard || !flow.rate(rating, activeCard.id)) return;
  sessionResults = flow.results();
  store.update(latest => review(latest, activeCard.id, rating, { now: new Date(), spoken }));
  spoken = false;
  if (flow.finished()) return go('/result');
  activeCard = findCard(flow.current());
  renderCard();
}
function start(ids) {
  spoken = false;
  if (!ids.length) return go('/');
  flow = createSessionFlow(ids);
  sessionResults = { again: 0, good: 0, easy: 0 };
  activeCard = findCard(flow.current());
  if (!activeCard) return go('/');
  go('/session');
}
const screens = createAppScreens({ store, show, showNotice, go,
  start, results: () => sessionResults, playback, refreshSettings: force => screens.settings(force) });
function renderCard() {
  if (!flow || !activeCard) return go('/');
  spoken = false;
  const screen = createSessionCard({ card: activeCard, state: store.get(), position: flow.position(), speaker, playback,
    recognizer, recorder, onClose: () => go('/'), onRate: rate, onSpoken: () => { spoken = true; }
  });
  show(screen);
  activeSpeechPanel = screen.speechPanel;
}
function render() {
  if (renderedHash === location.hash && currentScreen) return;
  renderedHash = location.hash;
  const path = location.hash.slice(1) || '/';
  if (path === '/session') {
    if (!flow || !activeCard || flow.finished()) return go('/');
    return renderCard();
  }
  dispose();
  if (path.startsWith('/unit/')) return screens.unit(UNITS.find(unit => unit.id === path.split('/')[2]) || UNITS[0]);
  if (path === '/settings') return screens.settings(true);
  if (path === '/result') return flow?.finished() ? screens.result() : go('/');
  screens.home();
}
window.addEventListener('hashchange', render);
function refreshVisibleScreen() {
  store.refresh();
  const path = location.hash.slice(1) || '/';
  if (path === '/') screens.home();
  else if (path === '/settings') screens.settings(true);
  else if (path === '/result' && flow?.finished()) screens.result();
}
window.addEventListener('storage', refreshVisibleScreen);
window.addEventListener('pageshow', refreshVisibleScreen);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') refreshVisibleScreen();
});
notice.querySelector('button').addEventListener('click', () => {
  notice.hidden = true;
  storageWarningVisible = false;
});
try {
  if (navigator.storage?.persist) void navigator.storage.persist().catch(() => {});
} catch {}
render();
