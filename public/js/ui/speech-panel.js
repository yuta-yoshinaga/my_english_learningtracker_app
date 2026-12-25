import { button, node } from './dom.js';
import { speechMessage } from './messages.js';
import { createSpeechController } from './speech-controller.js';

const SERVICE_NOTICE = '音声認識にはAppleまたはGoogleのブラウザー音声サービスを使います。このアプリ自体は音声を保存・送信しません。';
let serviceNoticeShown = false;

export function createSpeechPanel({ speaker, playback = speaker, recognizer, recorder, rate, text,
  showSample = true, recommendTypingOnly = false, onTranscript, onRecorded }) {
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
  let audio = null;
  let primary;
  let recordButton;

  const controller = createSpeechController({ recognizer, recorder, speaker,
    onMode(mode, message = '') {
      if (!alive) return;
      if (mode === 'starting') {
        audio?.remove();
        audio = null;
      }
      primary.textContent = mode === 'listening' ? '止める' : '話す';
      primary.classList.toggle('is-active', mode === 'listening');
      primary.disabled = mode === 'starting' || mode === 'recording';
      if (recordButton) {
        recordButton.textContent = mode === 'starting' || mode === 'recording' ? '録音を止める' : '録音する';
        recordButton.classList.toggle('is-active', mode === 'starting' || mode === 'recording');
      }
      const isReasonCode = /^[a-z-]+$/.test(message);
      status.textContent = isReasonCode
        ? (recommendTypingOnly && (message === 'no-speech' || message === 'timeout')
          ? (message === 'no-speech' ? '音声が聞こえませんでした。入力してみてください。' : '時間切れです。入力してみてください。')
          : speechMessage(message))
        : message;
    },
    onTranscript: result => {
      if (!alive) return;
      if (explain.textContent === SERVICE_NOTICE) explain.textContent = '';
      onTranscript?.(result);
    },
    onRecorded: url => {
      if (!alive) return;
      onRecorded?.();
      audio?.remove();
      audio = node('audio');
      audio.controls = true;
      audio.src = url;
      element.append(audio);
    }
  });

  const play = phrase => controller.play(phrase, { rate });
  if (!speaker.supported) explain.textContent = 'このブラウザーは読み上げに対応していません。';
  if (speaker.supported && showSample) sampleRow.append(button('お手本を聞く', () => play(text), 'secondary'));
  if (recorder.supported) {
    recordButton = button('録音する', () => {
      if (controller.mode === 'recording') void controller.finishRecording();
      else void controller.record();
    }, 'secondary');
    sampleRow.append(recordButton);
  } else {
    explain.textContent += ' 録音に対応していません。';
  }
  primary = button('話す', () => {
    if (!serviceNoticeShown) {
      serviceNoticeShown = true;
      explain.textContent = SERVICE_NOTICE;
    }
    controller.listen();
  }, 'primary');
  if (!recognizer.supported) {
    primary.hidden = true;
    explain.textContent += ' 音声入力に対応していません。';
  }
  speakRow.append(primary);
  afterRow.append(button('話さずに評価する', () => element.dispatchEvent(new CustomEvent('skip-rating')), 'text-button'));
  element.append(status, explain, sampleRow, speakRow, afterRow);
  return {
    element,
    cancel: () => controller.leave(),
    cancelCapture: () => controller.cancelCapture(),
    setText(message) { status.textContent = message; },
    dispose() { alive = false; controller.dispose(); }
  };
}
