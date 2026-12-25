import { button, node } from './dom.js';
import { speechMessage } from './messages.js';

let serviceNoticeShown = false;

export function createSpeechPanel({ speaker, recognizer, recorder, rate, text, showSample = true, onTranscript, onRecorded }) {
  const element = node('section');
  element.className = 'speech-panel';
  const status = node('p');
  status.className = 'status';
  status.setAttribute('aria-live', 'polite');
  const explain = node('p');
  explain.className = 'muted';
  const actions = node('div');
  actions.className = 'speech-actions';
  let alive = true;
  let listening = null;
  let recording = false;
  const cancel = () => {
    speaker.cancel();
    listening?.abort();
    listening = null;
    if (recording) recorder.stop();
    recording = false;
  };
  if (!speaker.supported) explain.textContent = 'このブラウザーは読み上げに対応していません。';
  if (speaker.supported && showSample) actions.append(button('お手本を聞く', () => { listening?.abort(); listening = null; recorder.stop(); speaker.speak(text, { rate }); }, 'secondary'));
  const primary = button('話す', () => {
    if (listening) {
      listening.stop();
      return;
    }
    speaker.cancel();
    recorder.stop();
    const showServiceNotice = !serviceNoticeShown;
    if (showServiceNotice) {
      serviceNoticeShown = true;
    }
    listening = recognizer.listen({ onInterim: text => { if (alive) status.textContent = `認識中: ${text}`; } });
    const handle = listening;
    handle.result.then(result => {
      if (!alive || listening !== handle) return;
      listening = null;
      if (!result.ok) status.textContent = speechMessage(result.reason);
      else {
        status.textContent = '';
        onTranscript?.(result.transcript);
      }
      primary.textContent = 'もう一度話す';
      primary.classList.remove('primary');
    });
    primary.textContent = '止める';
    status.textContent = showServiceNotice ? '聞いています。ブラウザーやOSの音声サービスを使う場合があります。' : '聞いています。';
  }, 'primary');
  if (!recognizer.supported) {
    primary.hidden = true;
    explain.textContent = `${explain.textContent} 音声入力に対応していません。`;
  }
  let recordButton;
  if (recorder.supported) {
    recordButton = button('録音して聞き比べる', async () => {
      speaker.cancel();
      listening?.abort();
      listening = null;
      if (!recording) {
        const started = await recorder.start();
        if (!alive) return;
        if (!started.ok) {
          status.textContent = speechMessage(`recorder-${started.reason}`);
          return;
        }
        recording = true;
        status.textContent = '録音中です。';
        recordButton.textContent = '録音を止める';
        return;
      }
      recording = false;
      const url = await recorder.stop();
      if (!alive) return;
      if (url) {
        onRecorded?.();
        const audio = node('audio');
        audio.controls = true;
        audio.src = url;
        element.append(audio);
      }
      status.textContent = '録音しました。';
      recordButton.textContent = '録音して聞き比べる';
    });
    actions.append(recordButton);
  } else {
    explain.textContent = `${explain.textContent} 録音に対応していません。`;
  }
  actions.append(primary);
  element.append(explain, actions, status);
  return { element, setText(text) { status.textContent = text; }, dispose() { alive = false; cancel(); } };
}
