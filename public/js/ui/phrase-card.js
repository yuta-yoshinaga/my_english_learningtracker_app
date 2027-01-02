import { button, node } from './dom.js';
import { renderFrame, renderHint } from './frame.js';
import { highlightPatternWords, markExtra, markMissed } from '../core/view-model.js';
import { matchPatternPositions } from '../core/grade.js';
import { hintParts } from '../core/hint.js';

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

export function createPhraseCard({ card, onTranscript, onRate, onSkipRate, speechPanel, bottomZone }) {
  const element = node('section');
  element.className = 'session-screen phrase-screen';
  element.append(node('h1', 'フレーズ'));
  const scroll = element;
  const bottom = bottomZone ?? node('nav');
  bottom.className = 'bottom-zone';
  scroll.append(node('p', card.ja, { lang: 'ja' }));
  const pattern = card.patterns.find(item => matchPatternPositions(card.en, item) !== null) ?? card.patterns[0];
  const answer = node('div');
  answer.className = 'phrase-answer recall-prompt';
  let hintLevel = 0;
  const revealButton = button('英文を見る', () => {
    answer.replaceChildren(renderFrame(card.en, pattern));
  }, 'secondary');
  const controls = node('div');
  controls.className = 'recall-controls';
  const hintButton = button('ヒントを見る', () => {
    hintLevel += 1;
    const shown = renderHint(hintParts(card.en, pattern, hintLevel));
    const previous = answer.querySelector('.frame');
    if (previous) previous.replaceWith(shown);
    else answer.insertBefore(shown, controls);
    if (hintLevel === 1) hintButton.textContent = 'もう少し見る';
    else {
      hintButton.remove();
      revealButton.focus();
    }
  }, 'secondary');
  controls.append(hintButton, revealButton);
  answer.append(controls);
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
  let heardLine = null;
  speechPanel.element.addEventListener('skip-rating', () => {
    speechPanel.cancelCapture();
    onSkipRate();
  });
  const keyboard = button('キーボードで入力', () => {
    speechPanel.cancelCapture();
    transcriptField.hidden = false;
    transcriptField.focus();
    keyboard.hidden = true;
    actions.insertBefore(confirmButton(), actions.querySelector('.rating-row'));
  }, 'text-button');
  actions.prepend(speechPanel.element);
  speechPanel.element.querySelector('.speech-after-row').append(keyboard);
  let attempt = null;
  const confirmButton = () => {
    let confirm = actions.querySelector('.typed-confirm');
    if (!confirm) {
      confirm = button('確認する', () => cardApi.confirmTyped(), 'secondary');
      confirm.classList.add('typed-confirm');
    }
    return confirm;
  };
  const showAttemptControls = () => {
    speechPanel.element.querySelector('.speech-after-row button').hidden = true;
    speechPanel.element.querySelector('.speech-after-row').hidden = true;
    if (!transcriptField.hidden) actions.append(confirmButton());
    actions.append(onRate());
  };
  cardApi = {
    element,
    bottom,
    setTranscript(transcript, recognized = true) {
      attempt = transcript;
      transcriptField.value = transcript;
      answer.replaceChildren(resultSentence(card.en, transcript, pattern));
      const misses = markMissed(card.en, transcript).filter(part => part.missed).map(part => part.text);
      const marked = markExtra(card.en, transcript);
      const extras = marked.filter(part => part.extra).map(part => part.text);
      heardLine = node('p', `${recognized ? '聞こえた英文' : '入力した英文'}: `, { class: 'muted' });
      for (const [index, part] of marked.entries()) {
        if (index) heardLine.append(document.createTextNode(' '));
        if (part.extra) {
          const span = node('span', part.text);
          span.className = 'extra-word';
          heardLine.append(span);
        } else heardLine.append(document.createTextNode(part.text));
      }
      answer.append(
        node('p', `抜けた語: ${misses.join('、') || 'なし'}`, { class: 'muted' }),
        node('p', `余分な語: ${extras.join('、') || 'なし'}`, { class: 'muted' }),
        heardLine
      );
      keyboard.hidden = false;
      heardLine.append(keyboard);
      actions.replaceChildren(speechPanel.element);
      showAttemptControls();
      if (recognized) onTranscript?.(transcript);
    },
    transcript: () => transcriptField.value,
    attempt: () => attempt,
    showRatings() { actions.replaceChildren(speechPanel.element); showAttemptControls(); },
    showRatingsOnce() { if (!actions.querySelector('.rating-row')) {
      actions.replaceChildren(speechPanel.element);
      showAttemptControls();
    } },
    confirmTyped() { this.setTranscript(transcriptField.value, false); },
    dispose() { speechPanel.dispose(); }
  };
  return cardApi;
}
