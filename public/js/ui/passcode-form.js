import { button, node } from './dom.js';
import { speechMessage } from './messages.js';

/** Ask once for the passcode that the speech service needs. */
export function createPasscodeForm({ passcode, message, onSaved }) {
  const form = node('form', undefined, { class: 'passcode-form' });
  const note = node('p', message);
  const input = node('input', undefined, { type: 'text', 'aria-label': '合言葉', autocapitalize: 'none',
    autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', maxlength: '100' });
  const save = button('保存', () => {}, 'secondary');
  save.type = 'submit';
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!input.value.trim() || save.disabled) return;
    save.disabled = true;
    note.textContent = '確認中…';
    const outcome = await passcode.save(input.value);
    save.disabled = false;
    if (outcome === 'ok') onSaved();
    else note.textContent = speechMessage(outcome);
  });
  form.append(note, input, save);
  return form;
}
