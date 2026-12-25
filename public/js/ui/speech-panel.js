import { button, node } from './dom.js';
import { speechMessage } from './messages.js';

let serviceNoticeShown = false;

export function createSpeechPanel({ speaker, playback = speaker,
 recognizer, recorder, rate, text, showSample = true, onTranscript,
  onRecorded }) {
  const element = node('section');
  element.className = 'speech-panel';
  const status = node('p');
  status.className = 'status';
  status.setAttribute('aria-live', 'polite');
  const explain = node('p');
  explain.className = 'muted';
  const sampleRow = node('div');
  sampleRow.className = 'speech-sample-row';
  const speakRow = node('div');
  speakRow.className = 'speech-speak-row';
  const afterRow = node('div');
  afterRow.className = 'speech-after-row';
  let alive = true;
  let listening = null;
  let recording = false;
  let starting = false;
  let audio = null;
  let recordButton;
  const restore = message => {
    listening = null;
    recording = false;
    starting = false;
    primary.textContent = '話す';
    primary.classList.remove('is-active');
    if (recordButton) {
      recordButton.textContent = '録音する';
      recordButton.classList.remove('is-active');
    }
    status.textContent = message;
  };
  const cancel = () => {
    listening?.abort();
    listening = null;
    void recorder.stop();
    recording = false;
    starting = false;
    speaker.cancel();
    restore('');
  };
  const cancelCapture = () => {
    listening?.abort();
    listening = null;
    void recorder.stop();
    recording = false;
    starting = false;
    restore('');
  };
  const play = phrase => {
    playback.speak(phrase, { rate });
  };
  if (!speaker.supported) explain.textContent = 'このブラウザーは読み上げに対応していません。';
  if (speaker.supported && showSample) sampleRow.append(button('お手本を聞く', () => play(text), 'secondary'));
  if (recorder.supported) {
    recordButton = button('録音する', async () => {
      if (starting) {
        starting = false;
        await recorder.stop();
        restore('');
        return;
      }
      if (recording) {
        const url = await recorder.stop();
        if (!alive) return;
        recording = false;
        if (url) {
          onRecorded?.();
          audio?.remove();
          audio = node('audio');
          audio.controls = true;
          audio.src = url;
          element.append(audio);
        }
        restore(url ? '録音しました。' : '');
        return;
      }
      listening?.abort();
      listening = null;
      restore('');
      speaker.cancel();
      starting = true;
      recordButton.textContent = '録音を止める';
      recordButton.classList.add('is-active');
      const started = await recorder.start();
      if (!alive || !starting) {
        await recorder.stop();
        return;
      }
      starting = false;
      if (!started.ok) {
        restore(speechMessage(started.reason));
        return;
      }
      recording = true;
      status.textContent = '録音中です。';
    }, 'secondary');
    sampleRow.append(recordButton);
  } else {
    explain.textContent += ' 録音に対応していません。';
  }
  const primary = button('話す', () => {
    if (listening) {
      listening.stop();
      return;
    }
    void recorder.stop();
    speaker.cancel();
    const showServiceNotice = !serviceNoticeShown;
    serviceNoticeShown = true;
    const handle = recognizer.listen({ onInterim: interim => {
      if (alive && listening === handle) status.textContent = `認識中: ${interim}`;
    } });
    listening = handle;
    primary.textContent = '止める';
    primary.classList.add('is-active');
    if (showServiceNotice) explain.textContent = '音声認識にはAppleまたはGoogleのブラウザー音声サービスを使います。このアプリ自体は音声を保存・送信しません。';
    status.textContent = '聞いています。';
    handle.result.then(result => {
      if (!alive || listening !== handle) return;
      if (result.ok) onTranscript?.(result.transcript);
      restore(result.ok || result.reason === 'aborted' ? '' : speechMessage(result.reason));
    });
  }, 'primary');
  if (!recognizer.supported) {
    primary.hidden = true;
    explain.textContent += ' 音声入力に対応していません。';
  }
  speakRow.append(primary);
  afterRow.append(button('話さずに評価する', () => element.dispatchEvent(new CustomEvent('skip-rating')), 'text-button'));
  element.append(status, explain, sampleRow, speakRow, afterRow);
  return { element, cancel, cancelCapture, setText(message) { status.textContent = message; }, dispose() { alive = false; cancel(); } };
}
