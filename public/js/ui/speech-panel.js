import { button, node } from './dom.js';
import { speechMessage } from './messages.js';
import { createPasscodeForm } from './passcode-form.js';
import { createSpeechController } from './speech-controller.js';
import { recordSpeechEvent } from '../speech/diagnostics.js';

const SERVICE_NOTICE = '音声認識にはAppleまたはGoogleのブラウザー音声サービスを使います。このアプリ自体は音声を保存・送信しません。';
const CLOUD_NOTICE = '「話す」の録音は、文字にするためCloudflareに送ります。録音は保存しません。';
const QUIET_REASONS = new Set(['aborted', 'no-result', 'no-start', 'timeout', 'no-data', 'offline', 'busy', 'server']);
let serviceNoticeShown = false;

export function createSpeechPanel({ speaker, recognizer, recorder, rate, text,
  showSample = true, recommendTypingOnly = false, onTranscript, onRecorded, passcode }) {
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
  const notice = recognizer.manualStop ? CLOUD_NOTICE : SERVICE_NOTICE;
  let alive = true;
  let audio = null;
  let primary;
  let redoButton;
  let recordButton;
  let ownButton;
  let sampleButton;
  let recordedUrl = null;
  let audioPlaying = false;

  const offerPlayback = url => {
    recordedUrl = url;
    audio = node('audio');
    audio.setAttribute('playsinline', '');
    audio.preload = 'auto';
    audio.src = url;
    ownButton.hidden = false;
    recordButton.textContent = '録音し直す';
    recordButton.setAttribute('aria-label', '録音し直す');
    ownButton.textContent = '自分の声';
    ownButton.setAttribute('aria-label', '自分の声を聞く');
    if (sampleButton) sampleButton.textContent = 'お手本';
    sampleButton?.setAttribute('aria-label', 'お手本を聞く');
    ownButton.classList.add('compact-speech-button');
    recordButton.classList.add('compact-speech-button');
    sampleButton?.classList.add('compact-speech-button');
    sampleRow.append(ownButton);
  };

  const controller = createSpeechController({ recognizer, recorder, speaker,
    onMode(mode, message = '') {
      if (!alive) return;
      if (redoButton) redoButton.hidden = !showSample || (mode !== 'listening' && mode !== 'transcribing');
      primary.textContent = mode === 'listening' ? '止める' : mode === 'transcribing' ? '中止' : '話す';
      primary.classList.toggle('is-active', mode === 'listening' || mode === 'transcribing');
      primary.disabled = mode === 'starting' || mode === 'recording';
      if (recordButton) {
        recordButton.textContent = mode === 'starting' || mode === 'recording'
          ? '録音を止める' : recordedUrl ? '録音し直す' : '録音する';
        recordButton.setAttribute('aria-label', recordButton.textContent);
        recordButton.classList.toggle('is-active', mode === 'starting' || mode === 'recording');
      }
      const isReasonCode = /^[a-z-]+$/.test(message);
      if (message === 'passcode' || message === 'passcode-wrong') {
        status.replaceChildren(createPasscodeForm({ passcode, message: speechMessage(message), onSaved: () => {
          if (alive) status.textContent = '合言葉を保存しました。「話す」を押してください。';
        } }));
      } else if (isReasonCode) {
        const text = message === 'no-start' ? speechMessage('no-start')
          : message === 'no-result' || message === 'timeout' ? speechMessage('no-result')
          : (recommendTypingOnly && (message === 'no-speech' || message === 'timeout')
          ? (message === 'no-speech' ? '音声が聞こえませんでした。入力してみてください。' : '時間切れです。入力してみてください。')
          : speechMessage(message));
        status.replaceChildren(document.createTextNode(text));
        if (!QUIET_REASONS.has(message)) status.append(node('small', `（コード: ${message}）`));
      } else status.textContent = message;
      status.hidden = status.textContent === '';
      explain.hidden = explain.textContent === '';
    },
    onTranscript: result => {
      if (!alive) return;
      if (explain.textContent === notice) explain.textContent = '';
      onTranscript?.(result);
    },
    onVoice: url => { if (alive) offerPlayback(url); },
    onRecorded: url => {
      if (!alive) return;
      onRecorded?.();
      offerPlayback(url);
      status.textContent = '録音しました。「自分の声を聞く」で確認できます。';
      status.hidden = false;
    },
    playbackActive: () => Boolean(audio && !audio.paused),
    onStopPlayback: () => {
      if (!audio || audio.paused) return;
      audio.pause();
      audio.currentTime = 0;
      audioPlaying = false;
      recordSpeechEvent('playback ended', { source: 'recording', reason: 'stopped' });
      if (ownButton) ownButton.textContent = '自分の声を聞く';
    }
  });

  const play = phrase => controller.play(phrase, { rate });
  ownButton = button('自分の声を聞く', () => {
    if (!audio || !recordedUrl) return;
    if (audioPlaying) {
      audio.pause();
      audio.currentTime = 0;
      audioPlaying = false;
      ownButton.textContent = '自分の声を聞く';
      return;
    }
    controller.cancelCapture();
    audioPlaying = true;
    recordSpeechEvent('playback play', { source: 'recording' });
    ownButton.textContent = '再生を止める';
    const reset = () => {
      if (audioPlaying) recordSpeechEvent('playback ended', { source: 'recording' });
      audioPlaying = false;
      ownButton.textContent = '自分の声を聞く';
    };
    audio.onended = reset;
    const playbackFailed = () => {
      recordSpeechEvent('playback error', { source: 'recording' });
      reset();
      status.textContent = '再生できませんでした。もう一度録音してください。';
    };
    audio.onerror = playbackFailed;
    try { Promise.resolve(audio.play()).catch(playbackFailed); }
    catch { playbackFailed(); }
  }, 'secondary');
  ownButton.hidden = true;
  ownButton.setAttribute('aria-label', '自分の声を聞く');
  if (!speaker.supported) explain.textContent = 'このブラウザーは読み上げに対応していません。';
  if (speaker.supported && showSample) {
    sampleButton = button('お手本を聞く', () => play(text), 'secondary');
    sampleButton.setAttribute('aria-label', 'お手本を聞く');
    sampleRow.append(sampleButton);
  }
  if (recorder.supported) {
    recordButton = button('録音する', () => {
      if (controller.mode === 'recording') void controller.finishRecording();
      else void controller.record();
    }, 'secondary');
    recordButton.setAttribute('aria-label', '録音する');
    sampleRow.append(recordButton);
  } else {
    explain.textContent += ' 録音に対応していません。';
  }
  primary = button('話す', () => {
    if (!serviceNoticeShown) {
      serviceNoticeShown = true;
      explain.textContent = notice;
    }
    controller.listen();
  }, 'primary');
  redoButton = button('やり直す', () => controller.restart(), 'secondary');
  redoButton.classList.add('speech-restart-button');
  redoButton.hidden = true;
  if (!recognizer.supported) {
    primary.hidden = true;
    explain.textContent += ' 音声入力に対応していません。';
  }
  speakRow.append(redoButton, primary);
  afterRow.append(button('話さずに評価する', () => element.dispatchEvent(new CustomEvent('skip-rating')), 'text-button'));
  element.append(status, explain);
  element.append(sampleRow, speakRow, afterRow);
  return {
    element,
    cancel: () => controller.leave(),
    cancelCapture: () => controller.cancelCapture(),
    setText(message) { status.textContent = message; },
    dispose() { alive = false; controller.dispose(); }
  };
}
