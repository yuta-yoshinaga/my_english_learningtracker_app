import { ALL_CARDS, UNITS, findCard } from './content/index.js';
import { localDay, review } from './core/progress.js';
import { createSessionFlow, readSessionSnapshot, writeSessionSnapshot } from './core/session-flow.js';
import { createAudioReset } from './core/audio-reset.js';
import { createStore } from './store.js';
import { createRecognizer } from './speech/recognizer.js';
import { exportSpeechEvents, recordSpeechEvent, restoreSpeechEvents } from './speech/diagnostics.js';
import { createSpeaker, createSpeechPlayback } from './speech/speaker.js';
import { createRecorder } from './speech/recorder.js';
import { createSessionCard } from './ui/session.js';
import { createAppScreens } from './ui/app-screens.js';

const app = document.querySelector('#app');
const notice = document.querySelector('#notice');
let flow = null;
let currentScreen = null;
let activeCard = null;
let activeSpeechPanel = null;
let spoken = false;
let sessionResults = { again: 0, good: 0, easy: 0 };
let renderedHash = '';
let renderedState = '';
let renderedDay = '';
let storageWarningVisible = false;
let refreshing = false;
let audioUsedThisPage = false;
const audioAttemptsWithResults = new Set();
let resetStorage;
try { resetStorage = globalThis.sessionStorage; } catch {}
const audioReset = createAudioReset({ storage: resetStorage });
const store = createStore({ getStorage: () => globalThis.localStorage, onWarning: showNotice,
  onRecovery: () => { storageWarningVisible = false; } });
const speaker = createSpeaker({ synthesis: globalThis.speechSynthesis,
  Utterance: globalThis.SpeechSynthesisUtterance, setTimeout, clearTimeout });
const recognizer = createRecognizer({ Recognition: globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition,
  isBusy: () => recorder.isBusy(),
  setTimeout, clearTimeout });
const recorder = createRecorder({ mediaDevices: navigator.mediaDevices,
  MediaRecorder: globalThis.MediaRecorder, URL, Blob });
const playback = createSpeechPlayback({ speaker, stopCapture: () => activeSpeechPanel?.cancelCapture() });

function showNotice(message) {
  const storageMessage = message.startsWith('保存領域') || message.startsWith('保存データ');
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
  if (!refreshing) screen.element.querySelector('h1')?.focus();
  renderedState = store.export();
  renderedDay = localDay(new Date());
}
function rate(rating) {
  if (!flow || !activeCard || !flow.rate(rating, activeCard.id)) return;
  sessionResults = flow.results();
  const savedProgress = store.update(latest => review(latest, activeCard.id, rating, { now: new Date(), spoken }));
  spoken = false;
  if (flow.finished()) return go('/result');
  activeCard = findCard(flow.current());
  if (savedProgress && audioReset.shouldReloadAfterRating(audioUsedThisPage)) {
    const savedSnapshot = writeSessionSnapshot(flow, undefined, exportSpeechEvents());
    if (savedSnapshot) {
      audioReset.resetStarted(true);
      location.reload();
      return;
    }
  }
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
function resetAudio() {
  recordSpeechEvent('audio reset', {});
  const saved = writeSessionSnapshot(flow, undefined, exportSpeechEvents());
  if (!saved) {
    showNotice('セッションを保存できませんでした。ページを再読み込みすると練習の続きは復元されません。');
    return;
  }
  audioReset.resetStarted(false);
  location.reload();
}
const screens = createAppScreens({ store, show, showNotice, go,
  start, results: () => sessionResults, playback, refreshSettings: force => screens.settings(force) });
function renderCard() {
  if (!flow || !activeCard) return go('/');
  spoken = false;
  const screen = createSessionCard({ card: activeCard, state: store.get(), position: flow.position(), speaker, playback,
    recognizer, recorder, onClose: () => go('/'), onRate: rate, onReset: resetAudio,
    onAudioUsed: () => { audioUsedThisPage = true; },
    canReset: () => audioReset.canOfferReset(),
    onSpeechEvent: (name, detail) => {
      if (name === 'tap') audioAttemptsWithResults.clear();
      if (name === 'result') {
        const attempt = detail.attempt ?? 0;
        if (!audioAttemptsWithResults.has(attempt)) {
          audioAttemptsWithResults.add(attempt);
          audioReset.result();
        }
      }
      if (name === 'deaf') audioReset.deaf();
    },
    onSpoken: () => { spoken = true; }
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
  const day = localDay(new Date());
  const state = store.export();
  if (state === renderedState && day === renderedDay) return;
  const path = location.hash.slice(1) || '/';
  const scroll = document.querySelector('.screen-scroll');
  const scrollTop = scroll?.scrollTop ?? 0;
  refreshing = true;
  try {
    if (path === '/') screens.home();
    else if (path === '/result' && flow?.finished()) screens.result();
    const nextScroll = document.querySelector('.screen-scroll');
    if (nextScroll) nextScroll.scrollTop = scrollTop;
  } finally { refreshing = false; }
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
if (location.hash === '#/session') {
  const restored = readSessionSnapshot(undefined, ALL_CARDS.map(card => card.id));
  if (restored) {
    flow = restored.flow;
    sessionResults = flow.results();
    activeCard = findCard(flow.current());
    restoreSpeechEvents(restored.events);
    if (!audioReset.state().automatic) showNotice('音声を立て直しました。「話す」を押してください。');
  } else {
    location.hash = '#/';
  }
}
render();
