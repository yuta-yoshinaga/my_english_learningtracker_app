import { recordSpeechEvent } from './diagnostics.js';

/** Create a speech synthesis adapter with one voice listener per instance. */
export function createSpeaker({ synthesis, Utterance, setTimeout: later = globalThis.setTimeout, clearTimeout: clear = globalThis.clearTimeout }) {
  let current = null;
  let timer = null;
  let activeCue = null;
  const chooseVoice = utterance => {
    const voices = synthesis?.getVoices?.() || [];
    const voice = voices.find(item => item.default === true && /^en-US(?:-|$)/i.test(item.lang));
    if (voice) utterance.voice = voice;
  };
  const clearWatchdog = () => {
    if (timer !== null) {
      clear(timer);
      timer = null;
    }
  };
  const cancel = () => {
    cancelCue();
    clearWatchdog();
    current = null;
    if (synthesis?.speaking || synthesis?.pending) {
      try { synthesis.cancel(); } catch {}
    }
  };
  const cue = () => new Promise(resolve => {
    if (!synthesis || typeof synthesis.speak !== 'function' || typeof Utterance !== 'function') {
      resolve(false);
      return;
    }
    let utterance;
    try {
      utterance = new Utterance('Okay');
    } catch {
      resolve(false);
      return;
    }
    let done = false;
    let watchdog = null;
    const finish = ended => {
      if (done) return;
      done = true;
      if (watchdog !== null) clear(watchdog);
      utterance.onend = null;
      utterance.onerror = null;
      if (activeCue?.utterance === utterance) activeCue = null;
      resolve(ended);
    };
    utterance.lang = 'en-US';
    utterance.volume = 0.2;
    utterance.rate = 1.4;
    chooseVoice(utterance);
    utterance.onend = () => finish(true);
    utterance.onerror = () => finish(false);
    watchdog = later(() => finish(false), 2500);
    activeCue = { utterance, finish };
    try {
      synthesis.speak(utterance);
    } catch {
      finish(false);
    }
  });
  const cancelCue = () => {
    if (!activeCue) return;
    const cueToCancel = activeCue;
    cueToCancel.finish(false);
    try {
      synthesis.cancel();
    } catch {}
  };
  const speak = (text, { rate = 0.9, onEnd = () => {} } = {}) => {
    cancel();
    if (!synthesis || typeof synthesis.speak !== 'function' || typeof Utterance !== 'function') {
      return false;
    }
    let utterance;
    try {
      utterance = new Utterance(text);
    } catch {
      return false;
    }
    utterance.lang = 'en-US';
    utterance.rate = rate;
    current = utterance;
    recordSpeechEvent('playback play', { source: 'sample' });
    chooseVoice(utterance);
    const finish = () => {
      if (current !== utterance) {
        return;
      }
      clearWatchdog();
      current = null;
      recordSpeechEvent('playback ended', {});
      onEnd();
    };
    utterance.onend = finish;
    utterance.onerror = finish;
    timer = later(finish, Math.max(10000, String(text).length * 150));
    try {
      synthesis.speak(utterance);
    } catch {
      clearWatchdog();
      current = null;
      return false;
    }
    return true;
  };
  return { supported: Boolean(synthesis && typeof Utterance === 'function'), speak, cue, cancel, cancelCue,
    isActive: () => Boolean(synthesis?.speaking || synthesis?.pending) };
}

export function createSpeechPlayback({ speaker, stopCapture = () => {} }) {
  return {
    speak(text, options) {
      stopCapture();
      return speaker.speak(text, options);
    },
    setStopCapture(callback) {
      stopCapture = callback;
    }
  };
}
