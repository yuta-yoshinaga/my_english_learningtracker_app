import { button, node, screen } from './dom.js';
import { renderFrame } from './frame.js';
import { highlightPatternWords } from '../core/view-model.js';
import { diffWords } from '../core/text.js';

function resultSentence(sentence, transcript) {
  const result = node('p');
  result.className = 'hero-sentence';
  result.lang = 'en';
  const expected = highlightPatternWords(sentence, sentence).map(part => part.word);
  const heard = new Set(highlightPatternWords(transcript, transcript).map(part => part.word.toLowerCase()));
  for (const word of expected) {
    const span = node('span', `${word} `);
    if (!heard.has(word.toLowerCase())) span.className = 'missed-word';
    result.append(span);
  }
  return result;
}

export function createPhraseCard({ card, reviewed, onTranscript, onRate, onSkipRate, speechPanel }) {
  const view = screen('フレーズ', 'session-screen phrase-screen');
  view.element.append(node('p', card.ja, { lang: 'ja' }));
  const answer = node('div');
  if (reviewed) {
    answer.className = 'recall-prompt';
    answer.append(button('英文を見る', () => { answer.replaceChildren(renderFrame(card.en, card.patterns[0])); }, 'secondary'));
  } else {
    answer.append(renderFrame(card.en, card.patterns[0]));
  }
  answer.classList.add('phrase-answer');
  view.element.append(answer);
  const transcriptField = node('textarea');
  transcriptField.setAttribute('aria-label', '英文を入力');
  transcriptField.maxLength = 500;
  transcriptField.hidden = true;
  view.element.append(transcriptField);
  const actions = node('div');
  actions.className = 'bottom-zone';
  let cardApi;
  actions.append(button('話さずに評価する', onSkipRate, 'text-button'), button('キーボードで入力', () => {
    transcriptField.hidden = false;
    transcriptField.focus();
    if (!actions.querySelector('.typed-confirm')) {
      const confirm = button('確認する', () => cardApi.confirmTyped(), 'text-button');
      confirm.classList.add('typed-confirm');
      actions.append(confirm);
    }
  }, 'text-button'));
  view.element.append(speechPanel.element, actions);
  let attempt = null;
  cardApi = {
    element: view.element,
    setTranscript(transcript, recognized = true) {
      attempt = transcript;
      transcriptField.value = transcript;
      answer.replaceChildren(resultSentence(card.en, transcript));
      const misses = diffWords(card.en, transcript).filter(part => part.type === 'missing').map(part => part.word);
      answer.append(node('p', `抜けた語: ${misses.join('、') || 'なし'}`, { class: 'muted' }), node('p', `聞こえた英文: ${transcript}`, { class: 'muted' }));
      actions.replaceChildren(onRate());
      if (recognized) onTranscript?.(transcript);
    },
    transcript: () => transcriptField.value,
    attempt: () => attempt,
    showRatings() { actions.replaceChildren(onRate()); },
    showRatingsOnce() { if (!actions.querySelector('.rating-row')) actions.replaceChildren(onRate()); },
    confirmTyped() { this.setTranscript(transcriptField.value, false); },
    dispose() { speechPanel.dispose(); }
  };
  return cardApi;
}
