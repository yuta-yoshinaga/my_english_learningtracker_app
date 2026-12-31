import { button, node } from './dom.js';
import { createFeedbackClient } from '../speech/feedback-client.js';
import { feedbackView } from '../core/feedback-view.js';
import { createPasscodeForm } from './passcode-form.js';
import { speechMessage } from './messages.js';

export function createFeedbackPanel({ card, passcode, playback, rate, target }) {
  const client = createFeedbackClient({ passcode });
  let active = null;
  let pendingAnswer = '';
  let successfulAnswer = null;
  let alive = true;
  let form = null;
  const cancel = () => { active?.abort(); active = null; pendingAnswer = ''; form = null; };
  const clear = () => { cancel(); successfulAnswer = null; target.replaceChildren(); };
  const check = answer => {
    const key = answer.trim();
    if (!alive || !key || pendingAnswer === key || successfulAnswer === key) return;
    clear();
    pendingAnswer = key;
    target.replaceChildren(node('p', 'AIが確認しています…'));
    const request = client.ask(card.questionEn, answer);
    active = request;
    void request.result.then(outcome => {
      if (!alive || active !== request) return;
      active = null;
      pendingAnswer = '';
      if (!outcome.ok) {
        if (outcome.reason === 'passcode' || outcome.reason === 'passcode-wrong') {
          const message = outcome.reason === 'passcode' ? 'AIの確認を使うには合言葉が必要です。最初の1回だけ入力してください。'
            : speechMessage('passcode-wrong');
          // Saving takes a moment. An answer that was replaced or left meanwhile must not be sent.
          const current = createPasscodeForm({ passcode, message, onSaved: () => { if (form === current) check(answer); } });
          form = current;
          target.replaceChildren(current);
        } else {
          const code = outcome.code;
          const message = code === 'network'
            ? '通信できませんでした。電波を確かめて、もう一度「確認する」を押してください。'
            : code === 'timeout'
              ? '返事に時間がかかりすぎました。もう一度「確認する」を押してください。'
              : outcome.reason === 'busy' ? speechMessage('busy') : 'AIの確認ができませんでした。お手本と比べてみてください。';
          target.replaceChildren(node('p', code ? `${message}（コード: ${code}）` : message));
        }
        return;
      }
      successfulAnswer = key;
      const result = feedbackView(answer, outcome.feedback);
      const content = [];
      if (result.answered && result.corrected) {
        content.push(node('h3', '直した文'));
        const corrected = node('p', result.corrected, { lang: 'en' });
        corrected.className = 'feedback-corrected';
        content.push(corrected, button('直した文を聞く', () => playback.speak(result.corrected, { rate }), 'secondary'));
        for (const mistake of result.mistakes) {
          const item = node('p');
          item.className = 'feedback-mistake';
          item.append(node('del', mistake.from), node('span', ` → ${mistake.to}. `), node('small', mistake.why));
          content.push(item);
        }
      } else if (result.answered) content.push(node('p', '直すところはありません。'));
      content.push(node('p', result.comment));
      content.push(node('small', 'AIの確認は間違うことがあります。', { class: 'muted' }));
      target.replaceChildren(...content);
    });
  };
  // Feedback that is already there stays: the learner may be typing the correction from it.
  const edited = () => { if (active || form) clear(); };
  return { check, clear, cancel, edited, dispose() { alive = false; cancel(); } };
}
