import { button, node } from './dom.js';
import { renderFrame } from './frame.js';

export function createTalkCard({ card, onSpeak, onCheck, speechPanel, bottomZone }) {
  const element = node('section');
  element.className = 'session-screen talk-screen';
  element.append(node('h1', '質問に答える'));
  const question = node('p', card.questionEn);
  question.className = 'question-hero';
  question.lang = 'en';
  const listens = node('div');
  listens.className = 'talk-listen-row';
  listens.append(button('質問を聞く', () => onSpeak(card.questionEn), 'text-button'));
  const japanese = node('p', card.questionJa);
  japanese.hidden = true;
  listens.append(button('日本語を見る', () => {
    speechPanel.cancelCapture();
    japanese.hidden = !japanese.hidden;
  }, 'text-button'));
  element.append(question, listens, japanese, node('h2', '使える書き出し'));
  for (const starter of card.starters) element.append(renderFrame(starter));
  const input = node('textarea');
  input.setAttribute('aria-label', '英語の回答');
  input.maxLength = 1000;
  input.setAttribute('autocapitalize', 'sentences');
  input.setAttribute('autocomplete', 'off');
  input.setAttribute('spellcheck', 'false');
  input.lang = 'en';
  input.addEventListener('focus', () => speechPanel.cancelCapture());
  const privacy = node('p', '答えの文は、確認のためCloudflareのAIに送ります。保存しません。', { class: 'muted send-notice' });
  element.append(input);
  const bottom = bottomZone ?? node('nav');
  bottom.className = 'bottom-zone';
  const feedback = node('div');
  feedback.className = 'talk-feedback';
  const result = node('div');
  result.className = 'talk-result';
  const aiFeedback = node('section');
  aiFeedback.className = 'ai-feedback';
  aiFeedback.setAttribute('aria-live', 'polite');
  feedback.append(aiFeedback, result);
  element.append(feedback);
  const confirm = button('確認する', () => {
    speechPanel.cancelCapture();
    onCheck(input.value, bottom);
  }, 'secondary');
  const controls = node('div');
  controls.className = 'talk-bottom-row';
  const actions = node('div');
  actions.className = 'talk-controls-row';
  speechPanel.element.querySelector('.speech-sample-row').hidden = true;
  actions.append(speechPanel.element.querySelector('.speech-speak-row'), confirm);
  controls.append(speechPanel.element.querySelector('.status'), speechPanel.element.querySelector('.muted'), privacy, actions,
    speechPanel.element.querySelector('.speech-after-row'));
  bottom.append(controls);
  return { element, bottom, input, aiFeedback, result, setTranscript(text) { input.value = text; }, dispose() { speechPanel.dispose(); } };
}
