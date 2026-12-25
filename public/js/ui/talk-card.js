import { button, node, screen } from './dom.js';
import { renderFrame } from './frame.js';

export function createTalkCard({ card, onSpeak, onCheck, speechPanel }) {
  const view = screen('質問に答える', 'session-screen talk-screen');
  const question = node('p', card.questionEn);
  question.className = 'question-hero';
  question.lang = 'en';
  view.element.append(question, button('質問を聞く', () => onSpeak(card.questionEn), 'text-button'));
  const japanese = node('p', card.questionJa);
  japanese.hidden = true;
  view.element.append(button('日本語を見る', () => { japanese.hidden = !japanese.hidden; }, 'text-button'), japanese);
  view.element.append(node('h2', '使える書き出し'));
  for (const starter of card.starters) view.element.append(renderFrame(starter));
  const input = node('textarea');
  input.setAttribute('aria-label', '英語の回答');
  input.maxLength = 1000;
  view.element.append(input);
  const bottom = node('nav');
  bottom.className = 'bottom-zone';
  bottom.append(button('確認する', () => onCheck(input.value, bottom), 'primary'));
  bottom.append(speechPanel.element);
  view.element.append(bottom);
  return { element: view.element, setTranscript(text) { input.value = text; }, dispose() { speechPanel.dispose(); } };
}
