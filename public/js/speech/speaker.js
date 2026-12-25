/** Create a speech synthesis adapter with one voice listener per instance. */
export function createSpeaker({ synthesis, Utterance, setTimeout: later = globalThis.setTimeout, clearTimeout: clear = globalThis.clearTimeout }) {
  let current = null;
  let timer = null;
  let voicesRegistered = false;
  const chooseVoice = utterance => {
    const voices = synthesis?.getVoices?.() || [];
    utterance.voice = voices.find(voice => /^en-US$/i.test(voice.lang)) || voices.find(voice => /^en/i.test(voice.lang)) || null;
  };
  const clearWatchdog = () => {
    if (timer !== null) {
      clear(timer);
      timer = null;
    }
  };
  const cancel = () => {
    clearWatchdog();
    current = null;
    try { synthesis?.cancel?.(); } catch {}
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
    chooseVoice(utterance);
    if (!voicesRegistered) {
      synthesis.onvoiceschanged = () => {
        if (current) {
          chooseVoice(current);
        }
      };
      voicesRegistered = true;
    }
    const finish = () => {
      if (current !== utterance) {
        return;
      }
      clearWatchdog();
      current = null;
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
  return { supported: Boolean(synthesis && typeof Utterance === 'function'), speak, cancel };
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
