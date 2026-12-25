/** Coordinate speech capture without depending on the DOM. */
export function createSpeechController({ recognizer, recorder, speaker, onMode = () => {},
  onTranscript = () => {}, onRecorded = () => {}, onError = () => {} }) {
  let mode = 'idle';
  let token = 0;
  let recognition = null;
  let disposed = false;

  const transition = (next, { message = '', stopSpeaker = true, stopRecorder = true } = {}) => {
    const previous = mode;
    token += 1;
    recognition?.abort();
    recognition = null;
    if (stopRecorder && (previous === 'recording' || previous === 'starting')) void recorder.stop();
    if (stopSpeaker) speaker.cancel();
    mode = next;
    onMode(mode, message);
    return token;
  };

  const listen = () => {
    if (disposed || mode === 'starting' || mode === 'recording') return;
    if (mode === 'listening') {
      // stop() keeps what was already said; abort() would throw it away.
      recognition?.stop();
      return;
    }
    const attempt = transition('listening', { message: '聞いています。' });
    const handle = recognizer.listen({ onInterim: text => {
      if (!disposed && token === attempt && mode === 'listening') onMode(mode, `認識中: ${text}`);
    } });
    recognition = handle;
    handle.result.then(result => {
      if (disposed || token !== attempt || mode !== 'listening') return;
      recognition = null;
      mode = 'idle';
      onMode(mode, result.ok ? '' : result.reason);
      if (result.ok) onTranscript(result.transcript);
    });
  };

  const record = async () => {
    if (disposed) return;
    if (mode === 'starting' || mode === 'recording') {
      transition('idle');
      return;
    }
    const attempt = transition('starting');
    const started = await recorder.start();
    if (disposed || token !== attempt || mode !== 'starting') {
      return;
    }
    if (!started.ok) {
      transition('idle', { message: started.reason });
      return;
    }
    transition('recording', { message: '録音中です。', stopRecorder: false, stopSpeaker: false });
  };

  const finishRecording = async () => {
    if (mode === 'starting') {
      transition('idle');
      return;
    }
    if (mode !== 'recording') return;
    const attempt = token;
    const url = await recorder.stop();
    if (disposed || token !== attempt || mode !== 'recording') return;
    transition('idle', { message: url ? '録音しました。' : '', stopRecorder: false, stopSpeaker: false });
    if (url) onRecorded(url);
  };

  return {
    get mode() { return mode; },
    listen,
    record,
    finishRecording,
    play(text, options) {
      transition('idle');
      speaker.speak(text, options);
    },
    leave() { transition('idle'); },
    cancelCapture() {
      if (mode === 'idle') return;
      transition('idle', { stopSpeaker: false });
    },
    dispose() { disposed = true; transition('idle'); }
  };
}
