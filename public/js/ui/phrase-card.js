import { button, node } from './dom.js';
import { renderFrame } from './frame.js';
import { highlightPatternWords, markMissed } from '../core/view-model.js';
import { matchPatternPositions } from '../core/grade.js';

function resultSentence(sentence, transcript, pattern) {
  const result = node('p');
  result.className = 'hero-sentence';
  result.lang = 'en';
  const highlighted = highlightPatternWords(sentence, pattern);
  for (const [index, part] of markMissed(sentence, transcript).entries()) {
    const span = node('span', `${part.text} `);
    if (part.missed) span.className = 'missed-word';
    if (highlighted[index]?.highlighted) span.classList.add('pattern-word');
    result.append(span);
  }
  return result;
}

export function createPhraseCard({ card, reviewed, onTranscript, onRate, onSkipRate, speechPanel, bottomZone }) {
  const element = node('section');
  element.className = 'session-screen phrase-screen';
  element.append(node('h1', 'フレーズ'));
  const scroll = element;
  const bottom = bottomZone ?? node('nav');
  bottom.className = 'bottom-zone';
  scroll.append(node('p', card.ja, { lang: 'ja' }));
  const pattern = card.patterns.find(item => matchPatternPositions(card.en, item) !== null) ?? card.patterns[0];
  const answer = node('div');
  if (reviewed) {
    answer.className = 'recall-prompt';
    answer.append(button('英文を見る', () => { answer.replaceChildren(renderFrame(card.en, pattern)); }, 'secondary'));
  } else {
    answer.append(renderFrame(card.en, pattern));
  }
  answer.classList.add('phrase-answer');
  scroll.append(answer);
  const transcriptField = node('textarea');
  transcriptField.setAttribute('aria-label', '英文を入力');
  transcriptField.maxLength = 500;
  transcriptField.setAttribute('autocapitalize', 'sentences');
  transcriptField.setAttribute('autocomplete', 'off');
  transcriptField.setAttribute('spellcheck', 'false');
  transcriptField.lang = 'en';
  transcriptField.hidden = true;
  transcriptField.addEventListener('focus', () => speechPanel.cancelCapture());
  scroll.append(transcriptField);
  const actions = bottom;
  let cardApi;
  speechPanel.element.addEventListener('skip-rating', () => {
    speechPanel.cancelCapture();
    onSkipRate();
  });
  const keyboard = button('キーボードで入力', () => {
    speechPanel.cancelCapture();
    transcriptField.hidden = false;
    transcriptField.focus();
    if (!actions.querySelector('.typed-confirm')) {
      const confirm = button('確認する', () => cardApi.confirmTyped(), 'text-button');
      confirm.classList.add('typed-confirm');
      actions.append(confirm);
    }
  }, 'text-button');
  const after = actions.querySelector('.speech-after-row');
  after.append(button('話さずに評価する', onSkipRate, 'text-button'), keyboard);
  actions.prepend(speechPanel.element);
  let attempt = null;
  const attemptRatings = () => {
    actions.querySelector('.speech-after-row')?.replaceChildren();
    const row = onRate();
    row.append(button('もう一度話す', () => {
      speechPanel.element.querySelector('.speech-speak-row button')?.click();
    }, 'rating-button retry-button'));
    return row;
  };
  cardApi = {
    element,
    bottom,
    setTranscript(transcript, recognized = true) {
      attempt = transcript;
      transcriptField.value = transcript;
      answer.replaceChildren(resultSentence(card.en, transcript, pattern));
      const misses = markMissed(card.en, transcript).filter(part => part.missed).map(part => part.text);
      answer.append(node('p', `抜けた語: ${misses.join('、') || 'なし'}`,
        { class: 'muted' }), node('p', `聞こえた英文: ${transcript}`, { class: 'muted' }));
      actions.replaceChildren(speechPanel.element, attemptRatings());
      if (recognized) onTranscript?.(transcript);
    },
    transcript: () => transcriptField.value,
    attempt: () => attempt,
    showRatings() { actions.replaceChildren(speechPanel.element, attemptRatings()); },
    showRatingsOnce() { if (!actions.querySelector('.rating-row')) actions.replaceChildren(speechPanel.element, attemptRatings()); },
    confirmTyped() { this.setTranscript(transcriptField.value, false); },
    dispose() { speechPanel.dispose(); }
  };
  return cardApi;
}
