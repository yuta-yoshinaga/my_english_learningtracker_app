import { button, node, screen } from './dom.js';
import { nextIntervalCaption } from '../core/view-model.js';
import { localDay } from '../core/progress.js';
import { acceptedPatterns, gradeComposition } from '../core/grade.js';
import { UNITS } from '../content/index.js';
import { createPhraseCard } from './phrase-card.js';
import { createTalkCard } from './talk-card.js';
import { createSpeechPanel } from './speech-panel.js';
import { renderFrame } from './frame.js';
import { createFeedbackPanel } from './feedback-panel.js';

export function createSession({ position, onClose, onRate }) {
  const view = screen('', 'session-shell');
  view.heading.remove();
  const header = node('header');
  header.className = 'session-header';
  const progress = node('progress', undefined, {
    max: position.total || 1,
    value: position.index || 0,
    'aria-label': 'セッションの進み具合'
  });
  header.append(button('やめる', onClose, 'text-button'), progress, node('span', `${position.index} / ${position.total}`));
  view.header.replaceWith(header);
  view.bottom.replaceWith(node('nav'));
  view.element.lastElementChild.className = 'bottom-zone';
  return {
    element: view.element,
    scroll: view.scroll,
    bottom: view.element.lastElementChild,
    ratings(cardState) {
      const row = node('div');
      row.className = 'rating-row';
      for (const [rating, label] of [['again', 'まだ'], ['good', 'できた'], ['easy', '余裕']]) {
        const control = button('', () => onRate(rating), 'rating-button');
        control.append(node('strong', label), node('small',
          nextIntervalCaption(rating, cardState, localDay(new Date()))));
        row.append(control);
      }
      return row;
    },
    dispose() {}
  };
}

export function createSessionCard({ card, state, position, speaker,
  playback, recognizer, recorder, onClose, onRate, onSpoken, passcode }) {
  let cancelActiveFeedback = () => {};
  const wrapper = createSession({ position, onClose, onRate: rating => { cancelActiveFeedback(); onRate(rating); } });
  let cardView;
  const rateRow = () => wrapper.ratings(state.cards[card.id] ?? null);
  const speechPanel = createSpeechPanel({ speaker, recognizer, recorder, passcode, rate: state.settings.rate,
    text: card.kind === 'phrase' ? card.en : card.questionEn, showSample: card.kind === 'phrase',
    recommendTypingOnly: card.kind === 'talk',
    onTranscript: transcript => { onSpoken(); cardView.setTranscript(transcript); },
    onRecorded: () => { onSpoken(); cardView.showRatingsOnce?.(); }
  });
  if (card.kind === 'phrase') {
    cardView = createPhraseCard({ card, speechPanel,
      bottomZone: wrapper.bottom, onTranscript: onSpoken,
      onSkipRate: () => wrapper.bottom.replaceChildren(rateRow()), onRate: rateRow
    });
  } else {
    let feedbackPanel;
    const showTalkRatings = () => {
      wrapper.bottom.querySelector('.rating-row')?.remove();
      wrapper.bottom.querySelector('.speech-after-row').hidden = true;
      // It was readable until the first answer was sent; now the ratings need the room.
      wrapper.bottom.querySelector('.send-notice').hidden = true;
      wrapper.bottom.append(rateRow());
    };
    speechPanel.element.addEventListener('skip-rating', () => {
      speechPanel.cancelCapture();
      showTalkRatings();
    });
    cardView = createTalkCard({ card, speechPanel, bottomZone: wrapper.bottom,
      onSpeak: text => playback.speak(text, { rate: state.settings.rate }),
      onCheck: answer => {
        if (!answer.trim()) feedbackPanel.clear();
        const unit = UNITS.find(candidate => candidate.cards.some(item => item.id === card.id));
        const result = gradeComposition(answer, { patterns: acceptedPatterns(card, unit), models: card.models });
        const feedback = cardView.result;
        if (answer.trim() === '') {
          feedback.replaceChildren(node('p', 'まず一文、話すか入力してみましょう。', { 'aria-live': 'polite' }));
          return;
        }
        const message = result.patternUsed
          ? '型が使えています。言い回しがお手本と違っても大丈夫です。'
          : '今回の型は見つかりませんでした。下の型を使って言い直してもOK、このまま進んでもOKです。';
        feedback.replaceChildren(node('p', message, { 'aria-live': 'polite' }));
        if (!result.patternUsed) {
          for (const frame of unit?.frames ?? []) feedback.append(renderFrame(frame.en));
        }
        feedback.append(node('h2', 'お手本の答え'));
        for (const model of card.models) {
          const listen = button('お手本を聞く', () => playback.speak(model, { rate: state.settings.rate }));
          feedback.append(node('p', model, { lang: 'en' }), listen);
        }
        showTalkRatings();
        feedbackPanel.check(answer);
        // Once, before the reply: a later scroll would pull the page away from someone who reads the models.
        cardView.aiFeedback.scrollIntoView({ block: 'start', behavior: 'smooth' });
      }
    });
    feedbackPanel = createFeedbackPanel({ card, passcode, playback, rate: state.settings.rate, target: cardView.aiFeedback });
    cancelActiveFeedback = feedbackPanel.cancel;
    cardView.input.addEventListener('input', feedbackPanel.edited);
    const originalSetTranscript = cardView.setTranscript;
    cardView.setTranscript = text => { feedbackPanel.clear(); originalSetTranscript(text); };
    const originalDispose = cardView.dispose;
    cardView.dispose = () => { feedbackPanel.dispose(); originalDispose(); };
  }
  wrapper.scroll.append(cardView.element);
  return { element: wrapper.element, speechPanel, dispose() { cardView.dispose(); wrapper.dispose(); } };
}
