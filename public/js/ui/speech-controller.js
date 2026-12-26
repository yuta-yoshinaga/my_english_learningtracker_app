import { recordSpeechEvent } from '../speech/diagnostics.js';

/** Coordinate speech capture without depending on the DOM. */
export function createSpeechController({ recognizer, recorder, speaker, onMode = () => {},
  onTranscript = () => {}, onRecorded = () => {}, onVoice = () => {},
  setTimeout: later = globalThis.setTimeout, clearTimeout: clear = globalThis.clearTimeout,
  playbackActive = () => false, onStopPlayback = () => {} }) {
  let mode = 'idle';
  let token = 0;
  let recognition = null;
  let disposed = false;
  let waitTimer = null;

  const transition = (next, { message = '', stopSpeaker = true, stopRecorder = true } = {}) => {
    const previous = mode;
    token += 1;
    if (waitTimer !== null) { clear(waitTimer); waitTimer = null; }
    recognition?.abort();
    recognition = null;
    if (stopRecorder && (previous === 'recording' || previous === 'starting')) void recorder.stop();
    if (stopSpeaker) speaker.cancel();
    if (stopRecorder) onStopPlayback();
    mode = next;
    onMode(mode, message);
    return token;
  };

  const beginListening = ({ alreadyListening = false } = {}) => {
    const wait = Boolean(speaker.isActive?.() || playbackActive() || recognizer.isClosing?.() || recorder.isBusy?.());
    const attempt = alreadyListening ? token : transition('listening', { message: '準備中…' });
    if (alreadyListening) onMode(mode, '準備中…');
    const begin = () => {
      waitTimer = null;
      if (disposed || token !== attempt || mode !== 'listening') return;
      let latestSpeechAttempt = 0;
      const handle = recognizer.listen({ onInterim: text => {
      if (!disposed && token === attempt && mode === 'listening') onMode(mode, `認識中: ${text}`);
      }, onEvent: (name, detail) => {
        if (disposed || token !== attempt || mode !== 'listening') return;
        if (detail.attempt && detail.attempt < latestSpeechAttempt) return;
        if (detail.attempt) latestSpeechAttempt = detail.attempt;
        if (name === 'onstart' || name === 'onaudiostart') {
          onMode(mode, recognizer.manualStop
            ? 'どうぞ、話してください。終わったら「止める」を押します。' : 'どうぞ、話してください。');
        }
        if (name === 'transcribing') onMode('transcribing', '文字にしています…');
        if (name === 'retry' || name === 'wait') {
          onMode(mode, '準備中…');
        }
      } });
      recognition = handle;
      handle.result.then(result => {
      if (disposed || token !== attempt || mode !== 'listening') return;
      recognition = null;
      mode = 'idle';
      onMode(mode, result.ok ? '' : result.reason);
      if (result.url) onVoice(result.url);
      if (result.ok) onTranscript(result.transcript);
      });
    };
    if (recorder.isBusy?.()) {
      const waitForRecorder = () => {
        if (disposed || token !== attempt || mode !== 'listening') return;
        if (recorder.isBusy() && Date.now() - waitStarted < 3000) { waitTimer = later(waitForRecorder, 50); return; }
        recordSpeechEvent('wait', { ms: 300 });
        waitTimer = later(begin, 300);
      };
      const waitStarted = Date.now();
      waitTimer = later(waitForRecorder, 50);
    } else if (wait) {
      recordSpeechEvent('wait', { ms: 300 });
      waitTimer = later(begin, 300);
    } else begin();
  };

  const listen = () => {
    if (disposed || mode === 'starting' || mode === 'recording') return;
    if (mode === 'listening') {
      if (waitTimer !== null) { transition('idle', { message: '' }); return; }
      // stop() keeps what was already said; abort() would throw it away.
      recognition?.stop();
      return;
    }
    beginListening();
  };

  const restart = () => {
    if (disposed || mode !== 'listening') return;
    token += 1;
    if (waitTimer !== null) { clear(waitTimer); waitTimer = null; }
    recognition?.abort();
    recognition = null;
    beginListening({ alreadyListening: true });
  };

  const record = async () => {
    if (disposed) return;
    if (mode === 'starting' || mode === 'recording') {
      transition('idle');
      return;
    }
    const attempt = transition('starting');
    let recordingAttempt = attempt;
    recorder.setOnUnexpectedStop?.(url => {
      if (disposed || token !== recordingAttempt || mode !== 'recording') return;
      transition('idle', { message: url ? '録音しました。「自分の声を聞く」で確認できます。' : 'no-data',
        stopRecorder: false, stopSpeaker: false });
      if (url) onRecorded(url);
    });
    const started = await recorder.start();
    if (disposed || token !== attempt || mode !== 'starting') {
      return;
    }
    if (!started.ok) {
      transition('idle', { message: started.reason === 'not-allowed' ? 'recorder-not-allowed' : started.reason });
      return;
    }
    transition('recording', { message: '録音中です。', stopRecorder: false, stopSpeaker: false });
    recordingAttempt = token;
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
    const message = url ? '録音しました。「自分の声を聞く」で確認できます。' : 'no-data';
    transition('idle', { message, stopRecorder: false, stopSpeaker: false });
    if (url) onRecorded(url);
  };

  return {
    get mode() { return mode; },
    listen,
    restart,
    record,
    finishRecording,
    play(text, options) {
      const busy = Boolean(recorder.isBusy?.());
      const attempt = transition('idle');
      onStopPlayback();
      if (!busy) { speaker.speak(text, options); return; }
      const waitForRelease = () => {
        if (disposed || token !== attempt) return;
        if (recorder.isBusy?.() && Date.now() - waitStarted < 3000) { waitTimer = later(waitForRelease, 50); return; }
        waitTimer = later(() => {
          waitTimer = null;
          if (!disposed && token === attempt) speaker.speak(text, options);
        }, 300);
      };
      const waitStarted = Date.now();
      waitTimer = later(waitForRelease, 50);
    },
    leave() { transition('idle'); },
    cancelCapture() {
      onStopPlayback();
      if (mode === 'idle') return;
      transition('idle', { stopSpeaker: false });
    },
    dispose() { disposed = true; transition('idle'); }
  };
}
