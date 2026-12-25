export function createSpeaker({ synthesis, Utterance, setTimeout: later, clearTimeout: clear }) {
  let current = null, timer = null;
  const cancel = () => { if (timer !== null) clear(timer); timer = null; current = null; synthesis?.cancel?.(); };
  const speak = (text, { rate = 0.9, onEnd = () => {} } = {}) => {
    cancel(); if (!synthesis || !Utterance) return false;
    const utterance = new Utterance(text); current = utterance; utterance.lang = 'en-US'; utterance.rate = rate;
    const choose = () => { const voices = synthesis.getVoices?.() || []; utterance.voice = voices.find(v => /^en-US$/i.test(v.lang)) || voices.find(v => /^en/i.test(v.lang)) || null; };
    choose(); synthesis.onvoiceschanged = choose;
    utterance.onend = () => { if (current !== utterance) return; clear(timer); timer = null; current = null; onEnd(); };
    utterance.onerror = utterance.onend; timer = later(() => { if (current === utterance) cancel(); }, Math.max(10000, text.length * 150));
    synthesis.speak(utterance); return true;
  };
  return { speak, cancel };
}
